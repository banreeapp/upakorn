import React, { useMemo, useState } from 'react';
import {
  EquipmentCategory,
  LoanRecord,
  MedicalEquipment,
} from '../types';
import {
  BarChart3,
  Layers,
  TrendingUp,
  ArrowUpRight,
  CalendarRange,
} from 'lucide-react';

interface DashboardChartsProps {
  loans: LoanRecord[];
  equipment: MedicalEquipment[];
  onOpenNewLoan?: () => void;
  onNavigateTab?: (tab: 'overview' | 'loans' | 'equipment' | 'new_loan' | 'audit') => void;
}

type PeriodMode = '6m' | '12m' | 'year';
type CategoryChartMode = 'loans' | 'inventory';

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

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

const CATEGORY_SHORT_LABEL: Record<string, string> = {
  'เตียงผู้ป่วย': 'เตียงผู้ป่วย',
  'อุปกรณ์ออกซิเจน': 'อุปกรณ์ออกซิเจน',
  'ที่นอนลมป้องกันแผลกดทับ': 'ที่นอนลมฯ',
  'รถเข็นผู้ป่วย (Wheelchair)': 'รถเข็นผู้ป่วย',
  'เครื่องดูดเสมหะ': 'เครื่องดูดเสมหะ',
  'อุปกรณ์ช่วยเดิน/พยุงตัว': 'อุปกรณ์ช่วยเดิน',
  'สุขภัณฑ์และเก้าอี้นั่งถ่าย': 'เก้าอี้นั่งถ่ายฯ',
  'อุปกรณ์อื่นๆ': 'อุปกรณ์อื่นๆ',
};

function parseDateSafe(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    const d = new Date(year, month, day);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getThaiShortYear(adYear: number): string {
  return String((adYear + 543) % 100).padStart(2, '0');
}

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  loans,
  equipment,
  onOpenNewLoan,
  onNavigateTab,
}) => {
  const currentYear = new Date().getFullYear();
  const [periodMode, setPeriodMode] = useState<PeriodMode>('6m');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [categoryMode, setCategoryMode] = useState<CategoryChartMode>('loans');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Available Christian years from loans + current year
  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    loans.forEach((loan) => {
      const borrowDate = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
      if (borrowDate) years.add(borrowDate.getFullYear());
      if (loan.status === 'returned') {
        const retDate = parseDateSafe(loan.returnDate || loan.updatedAt);
        if (retDate) years.add(retDate.getFullYear());
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [loans, currentYear]);

  // Monthly statistics computation
  const monthlyStats = useMemo(() => {
    const slots: {
      key: string;
      year: number;
      monthIndex: number;
      shortLabel: string;
      fullLabel: string;
      borrowed: number;
      returned: number;
      activeOrApproved: number;
      pending: number;
    }[] = [];

    if (periodMode === 'year') {
      for (let m = 0; m < 12; m++) {
        const key = `${selectedYear}-${String(m + 1).padStart(2, '0')}`;
        slots.push({
          key,
          year: selectedYear,
          monthIndex: m,
          shortLabel: THAI_SHORT_MONTHS[m],
          fullLabel: `${THAI_FULL_MONTHS[m]} ${selectedYear + 543}`,
          borrowed: 0,
          returned: 0,
          activeOrApproved: 0,
          pending: 0,
        });
      }
    } else {
      const count = periodMode === '6m' ? 6 : 12;
      const now = new Date();
      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const y = d.getFullYear();
        const m = d.getMonth();
        slots.push({
          key: toMonthKey(d),
          year: y,
          monthIndex: m,
          shortLabel: `${THAI_SHORT_MONTHS[m]} ${getThaiShortYear(y)}`,
          fullLabel: `${THAI_FULL_MONTHS[m]} ${y + 543}`,
          borrowed: 0,
          returned: 0,
          activeOrApproved: 0,
          pending: 0,
        });
      }
    }

    const slotMap = new Map(slots.map((s) => [s.key, s]));

    loans.forEach((loan) => {
      if (loan.status !== 'rejected') {
        const borrowDate = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
        if (borrowDate) {
          const slot = slotMap.get(toMonthKey(borrowDate));
          if (slot) {
            slot.borrowed += 1;
            if (loan.status === 'pending_approval') {
              slot.pending += 1;
            } else if (loan.status === 'approved' || loan.status === 'delivered') {
              slot.activeOrApproved += 1;
            }
          }
        }
      }

      if (loan.status === 'returned') {
        const retDate = parseDateSafe(loan.returnDate || loan.updatedAt);
        if (retDate) {
          const slot = slotMap.get(toMonthKey(retDate));
          if (slot) {
            slot.returned += 1;
          }
        }
      }
    });

    const totalBorrowed = slots.reduce((sum, s) => sum + s.borrowed, 0);
    const totalReturned = slots.reduce((sum, s) => sum + s.returned, 0);
    const maxVal = Math.max(
      4,
      ...slots.map((s) => Math.max(s.borrowed, s.returned))
    );

    // Compute clean integer Y-axis ceiling divisible by 4
    const step = maxVal <= 4 ? 1 : Math.ceil(maxVal / 4);
    const yMax = step * 4;
    const ticks = [0, step, step * 2, step * 3, yMax];

    return { slots, totalBorrowed, totalReturned, yMax, ticks };
  }, [loans, periodMode, selectedYear]);

  // Active detail month (hovered or latest month with data)
  const activeMonth = useMemo(() => {
    if (hoveredMonthIdx !== null && monthlyStats.slots[hoveredMonthIdx]) {
      return monthlyStats.slots[hoveredMonthIdx];
    }
    const lastWithActivity = [...monthlyStats.slots]
      .reverse()
      .find((s) => s.borrowed > 0 || s.returned > 0);
    return lastWithActivity ?? monthlyStats.slots[monthlyStats.slots.length - 1];
  }, [hoveredMonthIdx, monthlyStats.slots]);

  // Category breakdown computation
  const categoryStats = useMemo(() => {
    const categoryNames = new Set<string>(ALL_CATEGORIES);
    equipment.forEach((e) => categoryNames.add(e.category));
    loans.forEach((l) => {
      if (l.category) categoryNames.add(l.category);
    });

    const rows = Array.from(categoryNames).map((category) => {
      const catLoans = loans.filter((l) => l.category === category && l.status !== 'rejected');
      const activeCount = catLoans.filter(
        (l) => l.status === 'delivered' || l.status === 'approved'
      ).length;
      const returnedCount = catLoans.filter((l) => l.status === 'returned').length;
      const pendingCount = catLoans.filter((l) => l.status === 'pending_approval').length;
      const totalLoans = catLoans.length;

      const catEquip = equipment.filter((e) => e.category === category);
      const equipTotal = catEquip.length;
      const equipAvailable = catEquip.filter((e) => e.status === 'available').length;
      const equipBorrowed = catEquip.filter((e) => e.status === 'borrowed').length;
      const equipOther = equipTotal - equipAvailable - equipBorrowed;

      return {
        category,
        shortLabel: CATEGORY_SHORT_LABEL[category] || category,
        activeCount,
        returnedCount,
        pendingCount,
        totalLoans,
        equipTotal,
        equipAvailable,
        equipBorrowed,
        equipOther,
      };
    });

    rows.sort((a, b) => {
      if (categoryMode === 'loans') {
        if (b.totalLoans !== a.totalLoans) return b.totalLoans - a.totalLoans;
        return b.equipTotal - a.equipTotal;
      }
      if (b.equipTotal !== a.equipTotal) return b.equipTotal - a.equipTotal;
      return b.totalLoans - a.totalLoans;
    });

    const maxLoanTotal = Math.max(1, ...rows.map((r) => r.totalLoans));
    const maxEquipTotal = Math.max(1, ...rows.map((r) => r.equipTotal));
    const totalLoanEvents = rows.reduce((s, r) => s + r.totalLoans, 0);

    return { rows, maxLoanTotal, maxEquipTotal, totalLoanEvents };
  }, [loans, equipment, categoryMode]);

  const activeCategoryRow = useMemo(() => {
    if (selectedCategory) {
      return categoryStats.rows.find((r) => r.category === selectedCategory) ?? null;
    }
    return categoryStats.rows[0] ?? null;
  }, [selectedCategory, categoryStats.rows]);

  // SVG chart dimensions
  const svgWidth = periodMode === '6m' ? 560 : 720;
  const svgHeight = 236;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const slotCount = monthlyStats.slots.length;
  const slotW = plotW / slotCount;
  const barW = Math.min(18, Math.max(9, Math.floor(slotW * 0.28)));
  const barGap = 4;

  const returnRatePct =
    monthlyStats.totalBorrowed > 0
      ? Math.round((monthlyStats.totalReturned / monthlyStats.totalBorrowed) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Chart 1: Monthly Borrow-Return Grouped Bar Chart */}
      <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
        <div>
          {/* Header & Period Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm font-['Prompt']">
                  สถิติการยืม-คืนอุปกรณ์รายเดือน
                </h3>
                <p className="text-xs text-slate-500">
                  เปรียบเทียบจำนวนการยืมอุปกรณ์และการรับคืนในแต่ละเดือน
                </p>
              </div>
            </div>

            {/* Period Controls */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setPeriodMode('6m');
                  setHoveredMonthIdx(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  periodMode === '6m'
                    ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                6 เดือนล่าสุด
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeriodMode('12m');
                  setHoveredMonthIdx(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  periodMode === '12m'
                    ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                12 เดือน
              </button>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setPeriodMode('year');
                    setHoveredMonthIdx(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition flex items-center gap-1 ${
                    periodMode === 'year'
                      ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CalendarRange className="w-3 h-3" />
                  <span>รายปี</span>
                </button>
                {periodMode === 'year' && (
                  <select
                    aria-label="เลือกปี พ.ศ."
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                    className="ml-1 bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        พ.ศ. {y + 543}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Summary Bar + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                ยืมอุปกรณ์{' '}
                <strong className="font-mono tabular-nums text-teal-800">
                  {monthlyStats.totalBorrowed}
                </strong>{' '}
                ครั้ง
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                รับคืนแล้ว{' '}
                <strong className="font-mono tabular-nums text-emerald-700">
                  {monthlyStats.totalReturned}
                </strong>{' '}
                ครั้ง
              </span>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              <span>อัตราการรับคืนในช่วงนี้</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {returnRatePct}%
              </span>
            </div>
          </div>

          {/* Responsive SVG Chart */}
          <div className="relative overflow-x-auto">
            <div className={periodMode === '6m' ? 'min-w-[360px]' : 'min-w-[560px]'}>
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto select-none"
                role="img"
                aria-label="กราฟแท่งแสดงจำนวนการยืมและรับคืนอุปกรณ์การแพทย์รายเดือน"
              >
                {/* Horizontal gridlines & Y-axis ticks */}
                {monthlyStats.ticks.map((tickVal) => {
                  const yPos =
                    padTop + plotH - (tickVal / monthlyStats.yMax) * plotH;
                  return (
                    <g key={tickVal}>
                      <line
                        x1={padLeft}
                        y1={yPos}
                        x2={svgWidth - padRight}
                        y2={yPos}
                        stroke={tickVal === 0 ? '#cbd5e1' : '#e2e8f0'}
                        strokeDasharray={tickVal === 0 ? undefined : '3 3'}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {tickVal}
                      </text>
                    </g>
                  );
                })}

                {/* Grouped Month Bars */}
                {monthlyStats.slots.map((slot, idx) => {
                  const groupCenterX = padLeft + idx * slotW + slotW / 2;
                  const borrowX = groupCenterX - barW - barGap / 2;
                  const returnX = groupCenterX + barGap / 2;

                  const borrowH =
                    slot.borrowed > 0
                      ? Math.max(4, (slot.borrowed / monthlyStats.yMax) * plotH)
                      : 0;
                  const returnH =
                    slot.returned > 0
                      ? Math.max(4, (slot.returned / monthlyStats.yMax) * plotH)
                      : 0;

                  const borrowY = padTop + plotH - borrowH;
                  const returnY = padTop + plotH - returnH;
                  const isHighlighted = activeMonth?.key === slot.key && hoveredMonthIdx === idx;

                  return (
                    <g
                      key={slot.key}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonthIdx(idx)}
                      onMouseLeave={() => setHoveredMonthIdx(null)}
                      onClick={() =>
                        setHoveredMonthIdx((prev) => (prev === idx ? null : idx))
                      }
                    >
                      {/* Hover/Tap hit area */}
                      <rect
                        x={padLeft + idx * slotW + 2}
                        y={padTop}
                        width={Math.max(10, slotW - 4)}
                        height={plotH + padBottom - 4}
                        rx={6}
                        fill={isHighlighted ? '#f1f5f9' : 'transparent'}
                      />

                      {/* Borrowed bar */}
                      {slot.borrowed > 0 ? (
                        <rect
                          x={borrowX}
                          y={borrowY}
                          width={barW}
                          height={borrowH}
                          rx={4}
                          fill={isHighlighted ? '#115e59' : '#0f766e'}
                          className="transition-all duration-200"
                        />
                      ) : (
                        <rect
                          x={borrowX}
                          y={padTop + plotH - 2}
                          width={barW}
                          height={2}
                          rx={1}
                          fill="#e2e8f0"
                        />
                      )}

                      {/* Returned bar */}
                      {slot.returned > 0 ? (
                        <rect
                          x={returnX}
                          y={returnY}
                          width={barW}
                          height={returnH}
                          rx={4}
                          fill={isHighlighted ? '#059669' : '#10b981'}
                          className="transition-all duration-200"
                        />
                      ) : (
                        <rect
                          x={returnX}
                          y={padTop + plotH - 2}
                          width={barW}
                          height={2}
                          rx={1}
                          fill="#e2e8f0"
                        />
                      )}

                      {/* Value labels above bars when active or non-zero on 6m */}
                      {(isHighlighted || (periodMode === '6m' && slot.borrowed > 0)) && (
                        <text
                          x={borrowX + barW / 2}
                          y={borrowY - 4}
                          textAnchor="middle"
                          className="fill-teal-800 text-[10px] font-mono font-semibold"
                        >
                          {slot.borrowed}
                        </text>
                      )}
                      {(isHighlighted || (periodMode === '6m' && slot.returned > 0)) && (
                        <text
                          x={returnX + barW / 2}
                          y={returnY - 4}
                          textAnchor="middle"
                          className="fill-emerald-700 text-[10px] font-mono font-semibold"
                        >
                          {slot.returned}
                        </text>
                      )}

                      {/* X-axis Thai month label */}
                      <text
                        x={groupCenterX}
                        y={padTop + plotH + 18}
                        textAnchor="middle"
                        className={`text-[10px] ${
                          isHighlighted
                            ? 'fill-slate-900 font-semibold'
                            : 'fill-slate-500'
                        }`}
                      >
                        {slot.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {monthlyStats.totalBorrowed === 0 && monthlyStats.totalReturned === 0 && (
              <div className="mt-2 py-2.5 px-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <span>ยังไม่มีข้อมูลการยืม-คืนในช่วงเวลาที่เลือก</span>
                {onOpenNewLoan && (
                  <button
                    type="button"
                    onClick={onOpenNewLoan}
                    className="text-teal-700 font-semibold hover:underline inline-flex items-center gap-0.5"
                  >
                    ยื่นคำขอยืม <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Selected / Highlighted Month Detail Strip */}
        {activeMonth && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600">
              รายละเอียดเดือน{' '}
              <span className="font-semibold text-slate-800">
                {activeMonth.fullLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
              <span className="text-teal-800 font-semibold">
                ยืม {activeMonth.borrowed} ครั้ง
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-emerald-700 font-semibold">
                รับคืน {activeMonth.returned} ครั้ง
              </span>
              {activeMonth.activeOrApproved > 0 && (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="text-sky-700">
                    กำลังใช้งาน/รอส่ง {activeMonth.activeOrApproved}
                  </span>
                </>
              )}
              {activeMonth.pending > 0 && (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="text-amber-700">
                    รออนุมัติ {activeMonth.pending}
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Chart 2: Category Borrow-Return Horizontal Stacked Bar Chart */}
      <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 text-sm font-['Prompt']">
                  สถิติแยกตามประเภทอุปกรณ์
                </h3>
                <p className="text-xs text-slate-500">
                  {categoryMode === 'loans'
                    ? 'ยอดยืม-คืนสะสมจำแนกตามสถานะ'
                    : 'สัดส่วนอุปกรณ์ในคลังและกำลังใช้งาน'}
                </p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setCategoryMode('loans')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  categoryMode === 'loans'
                    ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ยอดยืม-คืน
              </button>
              <button
                type="button"
                onClick={() => setCategoryMode('inventory')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                  categoryMode === 'inventory'
                    ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                คลังอุปกรณ์
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 pb-3 mb-3 border-b border-slate-100 text-[11px] text-slate-600">
            {categoryMode === 'loans' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                  กำลังยืม/รอส่งมอบ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  รับคืนแล้ว
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
                  รออนุมัติ
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  พร้อมให้ยืม
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                  กำลังถูกยืม
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                  ซ่อมบำรุง/จอง
                </span>
              </>
            )}
          </div>

          {/* Horizontal Stacked Bars */}
          <div className="space-y-2.5">
            {categoryStats.rows.map((row) => {
              const isSelected = activeCategoryRow?.category === row.category;
              const total =
                categoryMode === 'loans' ? row.totalLoans : row.equipTotal;
              const maxScale =
                categoryMode === 'loans'
                  ? categoryStats.maxLoanTotal
                  : categoryStats.maxEquipTotal;

              const seg1Pct =
                categoryMode === 'loans'
                  ? (row.activeCount / maxScale) * 100
                  : (row.equipAvailable / maxScale) * 100;
              const seg2Pct =
                categoryMode === 'loans'
                  ? (row.returnedCount / maxScale) * 100
                  : (row.equipBorrowed / maxScale) * 100;
              const seg3Pct =
                categoryMode === 'loans'
                  ? (row.pendingCount / maxScale) * 100
                  : (row.equipOther / maxScale) * 100;

              return (
                <button
                  key={row.category}
                  type="button"
                  onMouseEnter={() => setSelectedCategory(row.category)}
                  onClick={() => setSelectedCategory(row.category)}
                  className={`w-full text-left p-2 rounded-xl transition ${
                    isSelected
                      ? 'bg-slate-50 ring-1 ring-slate-200'
                      : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span
                      className="font-medium text-slate-700 truncate"
                      title={row.category}
                    >
                      {row.shortLabel}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                      {categoryMode === 'loans' ? (
                        <span className="text-slate-800 font-semibold">
                          {row.totalLoans} ครั้ง
                        </span>
                      ) : (
                        <span className="text-slate-800 font-semibold">
                          ว่าง {row.equipAvailable}/{row.equipTotal} ชิ้น
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stacked Track */}
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                    {total > 0 ? (
                      <>
                        {seg1Pct > 0 && (
                          <div
                            style={{ width: `${seg1Pct}%` }}
                            className={`h-full transition-all duration-300 ${
                              categoryMode === 'loans'
                                ? 'bg-teal-700'
                                : 'bg-emerald-500'
                            }`}
                          />
                        )}
                        {seg2Pct > 0 && (
                          <div
                            style={{ width: `${seg2Pct}%` }}
                            className={`h-full transition-all duration-300 ${
                              categoryMode === 'loans'
                                ? 'bg-emerald-500'
                                : 'bg-teal-700'
                            }`}
                          />
                        )}
                        {seg3Pct > 0 && (
                          <div
                            style={{ width: `${seg3Pct}%` }}
                            className={`h-full transition-all duration-300 ${
                              categoryMode === 'loans'
                                ? 'bg-amber-400'
                                : 'bg-slate-400'
                            }`}
                          />
                        )}
                      </>
                    ) : (
                      <div className="w-0 h-full" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Category Detail Footer */}
        {activeCategoryRow && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 truncate max-w-[220px]">
              <span className="font-semibold text-slate-800">
                {activeCategoryRow.category}
              </span>
            </div>
            <div className="flex items-center gap-2.5 font-mono tabular-nums text-[11px]">
              <span className="text-teal-800">
                กำลังยืม {activeCategoryRow.activeCount}
              </span>
              <span className="text-emerald-700">
                คืนแล้ว {activeCategoryRow.returnedCount}
              </span>
              <span className="text-slate-500">
                คลังว่าง {activeCategoryRow.equipAvailable}/{activeCategoryRow.equipTotal}
              </span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigateTab(categoryMode === 'loans' ? 'loans' : 'equipment')
                  }
                  className="text-teal-700 hover:underline font-sans font-medium"
                >
                  ดูรายการ
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
