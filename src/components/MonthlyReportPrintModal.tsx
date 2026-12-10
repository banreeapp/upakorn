import React, { useMemo, useState } from 'react';
import {
  AppUser,
  EquipmentCategory,
  LoanRecord,
  MedicalEquipment,
  Subdistrict,
  SystemSettings,
} from '../types';
import { DEFAULT_SYSTEM_SETTINGS } from '../services/dbService';
import { formatThaiDate, formatThaiDateTime, getDaysRemaining, maskIdCard } from '../utils/pdpa';
import {
  Printer,
  X,
  FileSpreadsheet,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

interface MonthlyReportPrintModalProps {
  equipment: MedicalEquipment[];
  loans: LoanRecord[];
  systemSettings?: SystemSettings;
  currentUser: AppUser;
  onClose: () => void;
}

const THAI_FULL_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const ALL_CATEGORIES: EquipmentCategory[] = [
  'เตียงผู้ป่วย',
  'อุปกรณ์ออกซิเจน',
  'ที่นอนลมป้องกันแผลกดทับ',
  'รถเข็นผู้ป่วย (Wheelchair)',
  'เครื่องดูดเสมหะ',
  'อุปกรณ์ช่วยเดิน/พยุงตัว',
  'สุขภัณฑ์และเก้าอี้นั่งถ่าย',
  'อุปกรณ์อื่นๆ',
];

const SUBDISTRICTS: Subdistrict[] = ['ดอนพุด', 'ดงตะงาว', 'บ้านหลวง', 'ไผ่หลิ่ว'];

function parseDateSafe(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymd) {
    const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthThaiTitle(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const mIdx = Number(mStr) - 1;
  if (!Number.isFinite(y) || mIdx < 0 || mIdx > 11) return monthKey;
  return `${THAI_FULL_MONTHS[mIdx]} พ.ศ. ${y + 543}`;
}

function formatBaht(amount: number): string {
  return `฿${Math.round(amount).toLocaleString('th-TH')}`;
}

function formatCurrencyNum(amount: number): string {
  return Math.round(amount).toLocaleString('th-TH');
}

export const MonthlyReportPrintModal: React.FC<MonthlyReportPrintModalProps> = ({
  equipment,
  loans,
  systemSettings = DEFAULT_SYSTEM_SETTINGS,
  currentUser,
  onClose,
}) => {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => toMonthKey(now));
  const [includeDetailRows, setIncludeDetailRows] = useState<boolean>(true);

  // Build selectable month list (last 12 months + any month appearing in loans)
  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.add(toMonthKey(d));
    }
    loans.forEach((loan) => {
      const bDate = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
      if (bDate) keys.add(toMonthKey(bDate));
      if (loan.status === 'returned') {
        const rDate = parseDateSafe(loan.returnDate || loan.updatedAt);
        if (rDate) keys.add(toMonthKey(rDate));
      }
    });
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [loans]);

  const reportData = useMemo(() => {
    const equipById = new Map<string, MedicalEquipment>();
    const equipByCode = new Map<string, MedicalEquipment>();
    equipment.forEach((item) => {
      equipById.set(item.id, item);
      equipByCode.set(item.code.toLowerCase(), item);
    });

    const getEquipValue = (loan: LoanRecord): number => {
      const byId = equipById.get(loan.equipmentId);
      if (byId && typeof byId.unitValue === 'number') return byId.unitValue;
      const byCode = equipByCode.get(loan.equipmentCode.toLowerCase());
      if (byCode && typeof byCode.unitValue === 'number') return byCode.unitValue;
      return 0;
    };

    // Total inventory valuation
    let totalInventoryValue = 0;
    let availableValue = 0;
    let borrowedValue = 0;
    let reservedValue = 0;
    let maintenanceValue = 0;
    let unpricedCount = 0;

    equipment.forEach((item) => {
      const val = typeof item.unitValue === 'number' && item.unitValue > 0 ? item.unitValue : 0;
      if (val === 0) unpricedCount += 1;
      totalInventoryValue += val;
      if (item.status === 'available') availableValue += val;
      else if (item.status === 'borrowed') borrowedValue += val;
      else if (item.status === 'reserved') reservedValue += val;
      else if (item.status === 'maintenance') maintenanceValue += val;
    });

    // Monthly loans & returns
    const borrowedInMonth: LoanRecord[] = [];
    const returnedInMonth: LoanRecord[] = [];
    const monthActivityIds = new Set<string>();

    loans.forEach((loan) => {
      if (loan.status !== 'rejected') {
        const bDate = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
        if (bDate && toMonthKey(bDate) === selectedMonth) {
          borrowedInMonth.push(loan);
          monthActivityIds.add(loan.id);
        }
      }
      if (loan.status === 'returned') {
        const rDate = parseDateSafe(loan.returnDate || loan.updatedAt);
        if (rDate && toMonthKey(rDate) === selectedMonth) {
          returnedInMonth.push(loan);
          monthActivityIds.add(loan.id);
        }
      }
    });

    const borrowedMonthValue = borrowedInMonth.reduce((sum, l) => sum + getEquipValue(l), 0);
    const returnedMonthValue = returnedInMonth.reduce((sum, l) => sum + getEquipValue(l), 0);

    const activeLoansNow = loans.filter((l) => l.status === 'delivered');
    const activeLoansValue = activeLoansNow.reduce((sum, l) => sum + getEquipValue(l), 0);
    const overdueCount = activeLoansNow.filter(
      (l) => getDaysRemaining(l.expectedReturnDate).isOverdue
    ).length;

    const returnRatePct =
      borrowedInMonth.length > 0
        ? Math.round((returnedInMonth.length / borrowedInMonth.length) * 100)
        : 0;

    // Category summary table
    const catSet = new Set<string>(ALL_CATEGORIES);
    equipment.forEach((e) => catSet.add(e.category));
    loans.forEach((l) => {
      if (l.category) catSet.add(l.category);
    });

    const categoryRows = Array.from(catSet).map((category) => {
      const catEquip = equipment.filter((e) => e.category === category);
      const stockCount = catEquip.length;
      const stockValue = catEquip.reduce(
        (sum, e) => sum + (typeof e.unitValue === 'number' ? e.unitValue : 0),
        0
      );
      const inUseCount = catEquip.filter(
        (e) => e.status === 'borrowed' || e.status === 'reserved'
      ).length;
      const inUseValue = catEquip
        .filter((e) => e.status === 'borrowed' || e.status === 'reserved')
        .reduce((sum, e) => sum + (typeof e.unitValue === 'number' ? e.unitValue : 0), 0);

      const monthBorrowLoans = borrowedInMonth.filter((l) => l.category === category);
      const monthReturnLoans = returnedInMonth.filter((l) => l.category === category);
      const monthBorrowValue = monthBorrowLoans.reduce((s, l) => s + getEquipValue(l), 0);

      return {
        category,
        stockCount,
        stockValue,
        monthBorrowCount: monthBorrowLoans.length,
        monthBorrowValue,
        monthReturnCount: monthReturnLoans.length,
        inUseCount,
        inUseValue,
      };
    });

    // Subdistrict summary
    const subdistrictRows = SUBDISTRICTS.map((sub) => {
      const mBorrow = borrowedInMonth.filter((l) => l.subdistrict === sub);
      const mReturn = returnedInMonth.filter((l) => l.subdistrict === sub);
      const active = activeLoansNow.filter((l) => l.subdistrict === sub);
      return {
        subdistrict: sub,
        monthBorrow: mBorrow.length,
        monthReturn: mReturn.length,
        activeCount: active.length,
        activeValue: active.reduce((s, l) => s + getEquipValue(l), 0),
      };
    });

    // Location summary
    const locSet = new Set<string>(systemSettings.locations);
    equipment.forEach((e) => {
      if (e.location) locSet.add(e.location);
    });
    const locationRows = Array.from(locSet).map((loc) => {
      const items = equipment.filter((e) => e.location === loc);
      return {
        location: loc,
        totalCount: items.length,
        availableCount: items.filter((e) => e.status === 'available').length,
        borrowedCount: items.filter((e) => e.status === 'borrowed' || e.status === 'reserved').length,
        totalValue: items.reduce(
          (s, e) => s + (typeof e.unitValue === 'number' ? e.unitValue : 0),
          0
        ),
      };
    });

    // Transaction detail rows for the selected month
    const monthTransactions = loans
      .filter((l) => monthActivityIds.has(l.id))
      .map((l) => ({
        loan: l,
        value: getEquipValue(l),
        borrowedThisMonth: borrowedInMonth.some((b) => b.id === l.id),
        returnedThisMonth: returnedInMonth.some((r) => r.id === l.id),
      }));

    return {
      totalInventoryValue,
      availableValue,
      borrowedValue,
      reservedValue,
      maintenanceValue,
      unpricedCount,
      borrowedInMonth,
      returnedInMonth,
      borrowedMonthValue,
      returnedMonthValue,
      activeLoansNow,
      activeLoansValue,
      overdueCount,
      returnRatePct,
      categoryRows,
      subdistrictRows,
      locationRows,
      monthTransactions,
    };
  }, [equipment, loans, selectedMonth, systemSettings.locations]);

  const monthTitle = formatMonthThaiTitle(selectedMonth);
  const generatedAtLabel = formatThaiDateTime(new Date().toISOString());

  const handleStepMonth = (delta: number) => {
    const [yStr, mStr] = selectedMonth.split('-');
    const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
    setSelectedMonth(toMonthKey(d));
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const lines: string[] = [];
    lines.push([`รายงานสรุปสถิติมูลค่าและการยืม-คืนอุปกรณ์การแพทย์ประจำเดือน ${monthTitle}`].map(escapeCsv).join(','));
    lines.push([systemSettings.organizationName, systemSettings.appName].map(escapeCsv).join(','));
    lines.push([`วันที่ออกรายงาน: ${generatedAtLabel}`, `ผู้ออกรายงาน: ${currentUser.name}`].map(escapeCsv).join(','));
    lines.push('');

    lines.push('สรุปภาพรวมประจำเดือน');
    lines.push(['รายการ', 'จำนวน', 'มูลค่า (บาท)'].map(escapeCsv).join(','));
    lines.push(['ครุภัณฑ์ทั้งหมดในคลัง (ชิ้น)', equipment.length, Math.round(reportData.totalInventoryValue)].map(escapeCsv).join(','));
    lines.push(['ยอดยืมอุปกรณ์ในเดือนนี้ (ครั้ง)', reportData.borrowedInMonth.length, Math.round(reportData.borrowedMonthValue)].map(escapeCsv).join(','));
    lines.push(['ยอดรับคืนอุปกรณ์ในเดือนนี้ (ครั้ง)', reportData.returnedInMonth.length, Math.round(reportData.returnedMonthValue)].map(escapeCsv).join(','));
    lines.push(['อุปกรณ์ที่กำลังถูกยืมในชุมชนปัจจุบัน (รายการ)', reportData.activeLoansNow.length, Math.round(reportData.activeLoansValue)].map(escapeCsv).join(','));
    lines.push('');

    lines.push('ตารางสรุปแยกตามประเภทอุปกรณ์');
    lines.push([
      'ประเภทอุปกรณ์',
      'จำนวนในคลัง (ชิ้น)',
      'มูลค่ารวมในคลัง (บาท)',
      'ยืมในเดือน (ครั้ง)',
      'มูลค่าที่ยืมในเดือน (บาท)',
      'รับคืนในเดือน (ครั้ง)',
      'กำลังใช้งานปัจจุบัน (ชิ้น)',
      'มูลค่ากำลังใช้งาน (บาท)',
    ].map(escapeCsv).join(','));

    reportData.categoryRows.forEach((row) => {
      lines.push([
        row.category,
        row.stockCount,
        Math.round(row.stockValue),
        row.monthBorrowCount,
        Math.round(row.monthBorrowValue),
        row.monthReturnCount,
        row.inUseCount,
        Math.round(row.inUseValue),
      ].map(escapeCsv).join(','));
    });
    lines.push('');

    lines.push('สรุปรายการยืม-คืนในเดือนที่เลือก (คุ้มครองข้อมูล PDPA)');
    lines.push([
      'เลขคำขอ',
      'วันที่ยื่น/ส่งมอบ',
      'ชื่อผู้ป่วย',
      'เลขบัตร ปชช. (PDPA)',
      'ตำบล',
      'รหัสอุปกรณ์',
      'ชื่ออุปกรณ์',
      'มูลค่า (บาท)',
      'สถานะ',
      'วันที่รับคืน',
      'สภาพรับคืน',
    ].map(escapeCsv).join(','));

    reportData.monthTransactions.forEach(({ loan, value }) => {
      lines.push([
        loan.requestNo,
        formatThaiDate(loan.deliveryDate || loan.requestDate),
        loan.patientName,
        maskIdCard(loan.patientIdCard),
        `ต.${loan.subdistrict}`,
        loan.equipmentCode,
        loan.equipmentName,
        Math.round(value),
        getThaiStatusLabel(loan.status),
        loan.returnDate ? formatThaiDate(loan.returnDate) : '-',
        loan.returnCondition || '-',
      ].map(escapeCsv).join(','));
    });

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `รายงานยืมคืนและมูลค่า_${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const ReportSheet = ({ isPrintCopy = false }: { isPrintCopy?: boolean }) => (
    <div
      className={
        isPrintCopy
          ? 'bg-white text-slate-900 text-[11px] leading-relaxed'
          : 'p-6 sm:p-10 text-slate-900 text-xs leading-relaxed bg-white'
      }
    >
      {/* Official Report Header */}
      <div className="border-b-2 border-slate-800 pb-4 mb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-teal-800 uppercase tracking-wide">
            {systemSettings.organizationName}
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 font-['Prompt'] mt-0.5">
            รายงานสรุปสถิติมูลค่าและการยืม-คืนอุปกรณ์การแพทย์ประจำเดือน
          </h1>
          <p className="text-xs font-semibold text-slate-700 mt-0.5">
            ประจำเดือน <span className="text-teal-800">{monthTitle}</span> · {systemSettings.appName}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {systemSettings.serviceNetworkLabel}
          </p>
        </div>

        <div className="text-left sm:text-right text-[11px] text-slate-600 shrink-0 bg-slate-50 print:bg-white px-3 py-2 rounded-lg border border-slate-200 print:border-slate-300">
          <div>
            <strong>วันที่ออกรายงาน:</strong> {generatedAtLabel}
          </div>
          <div>
            <strong>ผู้ออกรายงาน:</strong> {currentUser.name}
          </div>
          <div>
            <strong>ติดต่อ:</strong> {systemSettings.contactPhone}
          </div>
        </div>
      </div>

      {/* Section 1: 4 Executive Valuation & Activity Metrics */}
      <div className="mb-5">
        <h2 className="font-bold text-xs sm:text-sm text-slate-800 font-['Prompt'] border-l-4 border-teal-700 pl-2 mb-3">
          ๑. สรุปภาพรวมมูลค่าครุภัณฑ์และสถิติการยืม-คืนประจำเดือน
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-300 p-3 bg-slate-50/70 print:bg-white">
            <div className="text-[11px] text-slate-500 font-medium">มูลค่าครุภัณฑ์ทั้งคลัง</div>
            <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {formatBaht(reportData.totalInventoryValue)}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 font-mono tabular-nums">
              ทั้งหมด {equipment.length} ชิ้น (ว่าง {equipment.filter((e) => e.status === 'available').length} ชิ้น)
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 p-3 bg-teal-50/50 print:bg-white">
            <div className="text-[11px] text-teal-800 font-medium">ยืมอุปกรณ์ในเดือนนี้</div>
            <div className="text-base sm:text-lg font-bold text-teal-800 font-mono tabular-nums mt-0.5">
              {reportData.borrowedInMonth.length} ครั้ง
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 font-mono tabular-nums">
              มูลค่าหมุนเวียน {formatBaht(reportData.borrowedMonthValue)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 p-3 bg-emerald-50/50 print:bg-white">
            <div className="text-[11px] text-emerald-800 font-medium">รับคืนในเดือนนี้</div>
            <div className="text-base sm:text-lg font-bold text-emerald-800 font-mono tabular-nums mt-0.5">
              {reportData.returnedInMonth.length} ครั้ง
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 font-mono tabular-nums">
              มูลค่ารับคืน {formatBaht(reportData.returnedMonthValue)} ({reportData.returnRatePct}%)
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 p-3 bg-amber-50/50 print:bg-white">
            <div className="text-[11px] text-amber-900 font-medium">ใช้งานในชุมชนปัจจุบัน</div>
            <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {formatBaht(reportData.activeLoansValue)}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 font-mono tabular-nums">
              {reportData.activeLoansNow.length} รายการ (เกินกำหนด {reportData.overdueCount})
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Category Valuation & Borrow-Return Table */}
      <div className="mb-5 break-inside-avoid">
        <h2 className="font-bold text-xs sm:text-sm text-slate-800 font-['Prompt'] border-l-4 border-teal-700 pl-2 mb-2.5">
          ๒. ตารางสรุปมูลค่าและการยืม-คืนแยกตามประเภทอุปกรณ์
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead className="bg-slate-100 print:bg-slate-200 text-slate-800">
              <tr>
                <th className="border border-slate-300 p-2 text-center w-9">ที่</th>
                <th className="border border-slate-300 p-2 text-left">ประเภทอุปกรณ์</th>
                <th className="border border-slate-300 p-2 text-right">ในคลัง (ชิ้น)</th>
                <th className="border border-slate-300 p-2 text-right">มูลค่าคลัง (บาท)</th>
                <th className="border border-slate-300 p-2 text-right">ยืมในเดือน (ครั้ง)</th>
                <th className="border border-slate-300 p-2 text-right">มูลค่าที่ยืม (บาท)</th>
                <th className="border border-slate-300 p-2 text-right">คืนในเดือน (ครั้ง)</th>
                <th className="border border-slate-300 p-2 text-right">กำลังใช้งาน (ชิ้น)</th>
                <th className="border border-slate-300 p-2 text-right">มูลค่าใช้งาน (บาท)</th>
              </tr>
            </thead>
            <tbody>
              {reportData.categoryRows.map((row, index) => (
                <tr key={row.category} className={index % 2 === 1 ? 'bg-slate-50/50 print:bg-white' : ''}>
                  <td className="border border-slate-300 p-1.5 text-center font-mono tabular-nums">
                    {index + 1}
                  </td>
                  <td className="border border-slate-300 p-1.5 font-medium text-slate-800">
                    {row.category}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.stockCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {formatCurrencyNum(row.stockValue)}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums font-semibold text-teal-800">
                    {row.monthBorrowCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {formatCurrencyNum(row.monthBorrowValue)}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums font-semibold text-emerald-700">
                    {row.monthReturnCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.inUseCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {formatCurrencyNum(row.inUseValue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 print:bg-slate-200 font-bold text-slate-900">
              <tr>
                <td colSpan={2} className="border border-slate-300 p-2 text-right">
                  รวมทั้งหมด
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums">
                  {equipment.length}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums">
                  {formatCurrencyNum(reportData.totalInventoryValue)}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums text-teal-900">
                  {reportData.borrowedInMonth.length}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums">
                  {formatCurrencyNum(reportData.borrowedMonthValue)}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums text-emerald-900">
                  {reportData.returnedInMonth.length}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums">
                  {reportData.categoryRows.reduce((s, r) => s + r.inUseCount, 0)}
                </td>
                <td className="border border-slate-300 p-2 text-right font-mono tabular-nums">
                  {formatCurrencyNum(
                    reportData.categoryRows.reduce((s, r) => s + r.inUseValue, 0)
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Section 3: Subdistrict & Location Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5 break-inside-avoid">
        <div>
          <h2 className="font-bold text-xs sm:text-sm text-slate-800 font-['Prompt'] border-l-4 border-teal-700 pl-2 mb-2">
            ๓. สรุปตามพื้นที่ ๔ ตำบล อ.ดอนพุด
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead className="bg-slate-100 print:bg-slate-200">
              <tr>
                <th className="border border-slate-300 p-1.5 text-left">ตำบล</th>
                <th className="border border-slate-300 p-1.5 text-right">ยืมเดือนนี้</th>
                <th className="border border-slate-300 p-1.5 text-right">คืนเดือนนี้</th>
                <th className="border border-slate-300 p-1.5 text-right">กำลังยืม</th>
                <th className="border border-slate-300 p-1.5 text-right">มูลค่าในพื้นที่ (฿)</th>
              </tr>
            </thead>
            <tbody>
              {reportData.subdistrictRows.map((row) => (
                <tr key={row.subdistrict}>
                  <td className="border border-slate-300 p-1.5 font-medium">ต.{row.subdistrict}</td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.monthBorrow}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.monthReturn}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.activeCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {formatCurrencyNum(row.activeValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="font-bold text-xs sm:text-sm text-slate-800 font-['Prompt'] border-l-4 border-teal-700 pl-2 mb-2">
            ๔. สรุปมูลค่าตามสถานที่จัดเก็บ / หน่วยบริการ
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead className="bg-slate-100 print:bg-slate-200">
              <tr>
                <th className="border border-slate-300 p-1.5 text-left">สถานที่จัดเก็บ</th>
                <th className="border border-slate-300 p-1.5 text-right">ทั้งหมด</th>
                <th className="border border-slate-300 p-1.5 text-right">ว่าง</th>
                <th className="border border-slate-300 p-1.5 text-right">ยืม/จอง</th>
                <th className="border border-slate-300 p-1.5 text-right">มูลค่า (฿)</th>
              </tr>
            </thead>
            <tbody>
              {reportData.locationRows.map((row) => (
                <tr key={row.location}>
                  <td className="border border-slate-300 p-1.5 font-medium truncate max-w-[140px]">
                    {row.location}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {row.totalCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums text-emerald-700">
                    {row.availableCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums text-teal-800">
                    {row.borrowedCount}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                    {formatCurrencyNum(row.totalValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 5: Monthly Transactions Detail Ledger (Optional, PDPA-masked) */}
      {includeDetailRows && (
        <div className="mb-6">
          <h2 className="font-bold text-xs sm:text-sm text-slate-800 font-['Prompt'] border-l-4 border-teal-700 pl-2 mb-2">
            ๕. รายละเอียดการยืม-คืนที่เกิดขึ้นในเดือน {monthTitle} ({reportData.monthTransactions.length} รายการ)
          </h2>

          {reportData.monthTransactions.length === 0 ? (
            <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center text-slate-500 text-[11px]">
              ไม่มีรายการยืมหรือรับคืนอุปกรณ์เกิดขึ้นในเดือน {monthTitle}
            </div>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <thead className="bg-slate-100 print:bg-slate-200">
                <tr>
                  <th className="border border-slate-300 p-1.5 text-left">เลขคำขอ / วันที่</th>
                  <th className="border border-slate-300 p-1.5 text-left">ผู้ป่วย (PDPA) / พื้นที่</th>
                  <th className="border border-slate-300 p-1.5 text-left">อุปกรณ์</th>
                  <th className="border border-slate-300 p-1.5 text-right">มูลค่า (฿)</th>
                  <th className="border border-slate-300 p-1.5 text-center">สถานะ</th>
                  <th className="border border-slate-300 p-1.5 text-left">รับคืน / สภาพ</th>
                </tr>
              </thead>
              <tbody>
                {reportData.monthTransactions.map(({ loan, value }) => (
                  <tr key={loan.id} className="break-inside-avoid">
                    <td className="border border-slate-300 p-1.5">
                      <div className="font-mono font-bold">{loan.requestNo}</div>
                      <div className="text-slate-500">
                        {formatThaiDate(loan.deliveryDate || loan.requestDate)}
                      </div>
                    </td>
                    <td className="border border-slate-300 p-1.5">
                      <div className="font-semibold text-slate-900">{loan.patientName}</div>
                      <div className="text-slate-500 font-mono">
                        {maskIdCard(loan.patientIdCard)} · ต.{loan.subdistrict}
                      </div>
                    </td>
                    <td className="border border-slate-300 p-1.5">
                      <div className="font-medium">{loan.equipmentName}</div>
                      <div className="font-mono text-slate-500">{loan.equipmentCode}</div>
                    </td>
                    <td className="border border-slate-300 p-1.5 text-right font-mono tabular-nums">
                      {value > 0 ? formatCurrencyNum(value) : '-'}
                    </td>
                    <td className="border border-slate-300 p-1.5 text-center font-medium">
                      {getThaiStatusLabel(loan.status)}
                    </td>
                    <td className="border border-slate-300 p-1.5">
                      {loan.returnDate
                        ? `${formatThaiDate(loan.returnDate)} (${loan.returnCondition || '-'})`
                        : `กำหนดคืน ${formatThaiDate(loan.expectedReturnDate)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Note on unpriced items & PDPA */}
      <div className="mb-6 text-[10px] text-slate-600 bg-slate-50 print:bg-white border border-slate-200 print:border-slate-300 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          ข้อมูลส่วนบุคคลในรายงานถูกปกปิดบางส่วนตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. ๒๕๖๒ (PDPA)
        </span>
        {reportData.unpricedCount > 0 && (
          <span className="flex items-center gap-1 text-amber-800 font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            มีครุภัณฑ์ {reportData.unpricedCount} ชิ้นที่ยังไม่ได้ระบุมูลค่า (สามารถเพิ่มราคาได้ที่เมนูคลังอุปกรณ์)
          </span>
        )}
      </div>

      {/* Sign-off Footer */}
      <div className="pt-4 border-t border-slate-300 grid grid-cols-2 gap-8 text-center text-[11px] break-inside-avoid">
        <div className="space-y-2">
          <div className="h-12 flex items-end justify-center">
            <div className="w-48 border-b border-dashed border-slate-400" />
          </div>
          <p className="font-medium">ลงชื่อ ...................................................... ผู้จัดทำรายงาน</p>
          <p className="text-slate-600">({currentUser.name})</p>
          <p className="text-slate-400 text-[10px]">วันที่ ......... / ................... / ............</p>
        </div>

        <div className="space-y-2">
          <div className="h-12 flex items-end justify-center">
            <div className="w-48 border-b border-dashed border-slate-400" />
          </div>
          <p className="font-medium">ลงชื่อ ...................................................... ผู้อนุมัติ / หัวหน้าหน่วยงาน</p>
          <p className="text-slate-600">(......................................................)</p>
          <p className="text-slate-400 text-[10px]">วันที่ ......... / ................... / ............</p>
        </div>
      </div>

      <div className="mt-6 text-center text-[9px] text-slate-400 border-t border-slate-200 pt-2">
        {systemSettings.appName} · {systemSettings.organizationName} · Firebase Project: upakorn-b68e3
      </div>
    </div>
  );

  return (
    <>
      {/* Screen Modal Preview + Controls */}
      <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex justify-center items-start">
        <div className="w-full max-w-5xl rounded-2xl bg-white shadow-2xl overflow-hidden my-2 border border-slate-200">
          {/* Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-slate-50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                <FileBarChart2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 font-['Prompt']">
                  รายงานสรุปสถิติมูลค่าและการยืม-คืนประจำเดือน
                </h2>
                <p className="text-xs text-slate-500">
                  เลือกเดือนที่ต้องการเพื่อพิมพ์เป็นเอกสารราชการ A4 / บันทึก PDF หรือส่งออกไฟล์ Excel (CSV)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Month Picker */}
              <div className="inline-flex items-center bg-white border border-slate-300 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => handleStepMonth(-1)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="เดือนก่อนหน้า"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1.5 px-2">
                  <Calendar className="w-3.5 h-3.5 text-teal-700" />
                  <select
                    aria-label="เลือกเดือนรายงาน"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-hidden"
                  >
                    {availableMonths.map((mKey) => (
                      <option key={mKey} value={mKey}>
                        {formatMonthThaiTitle(mKey)}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => handleStepMonth(1)}
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="เดือนถัดไป"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Detail Toggle */}
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-xl px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDetailRows}
                  onChange={(e) => setIncludeDetailRows(e.target.checked)}
                  className="rounded text-teal-600 focus:ring-teal-500"
                />
                <span>แนบตารางรายชื่อ (PDPA)</span>
              </label>

              {/* Export CSV */}
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 px-3.5 py-2 text-xs font-semibold transition"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>ส่งออก Excel (CSV)</span>
              </button>

              {/* Print / PDF */}
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์รายงาน / PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Paper Preview */}
          <div className="bg-slate-100 p-4 sm:p-6 max-h-[82vh] overflow-y-auto">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm max-w-[920px] mx-auto overflow-hidden">
              <ReportSheet />
            </div>
          </div>
        </div>
      </div>

      {/* Special Print View (A4 clean layout) */}
      <div className="print-only">
        <ReportSheet isPrintCopy />
      </div>
    </>
  );
};

function getThaiStatusLabel(status: LoanRecord['status']): string {
  switch (status) {
    case 'pending_approval':
      return 'รออนุมัติ';
    case 'approved':
      return 'อนุมัติ-รอส่งมอบ';
    case 'delivered':
      return 'กำลังใช้งาน';
    case 'returned':
      return 'รับคืนแล้ว';
    case 'rejected':
      return 'ไม่อนุมัติ';
    default:
      return status;
  }
}
