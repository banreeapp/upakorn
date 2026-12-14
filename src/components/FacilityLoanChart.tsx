import React, { useMemo, useState } from 'react';
import {
  LoanRecord,
  MedicalEquipment,
  SystemSettings,
} from '../types';
import { DEFAULT_SYSTEM_SETTINGS } from '../services/dbService';
import {
  Building2,
  BarChart3,
  Layers,
  ArrowUpRight,
  Package,
  MapPin,
} from 'lucide-react';

interface FacilityLoanChartProps {
  loans: LoanRecord[];
  equipment: MedicalEquipment[];
  systemSettings?: SystemSettings;
  onOpenNewLoan?: () => void;
  onNavigateTab?: (tab: 'overview' | 'loans' | 'equipment' | 'new_loan' | 'audit') => void;
}

type FacilityPeriod = 'all' | '6m' | '90d' | '30d';
type FacilityViewMode = 'status' | 'capacity';

function parseDateSafe(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    const d = new Date(
      Number(ymdMatch[1]),
      Number(ymdMatch[2]) - 1,
      Number(ymdMatch[3])
    );
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getCutoffDate(period: FacilityPeriod): Date | null {
  if (period === 'all') return null;
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === '30d') d.setDate(d.getDate() - 30);
  else if (period === '90d') d.setDate(d.getDate() - 90);
  else if (period === '6m') d.setMonth(d.getMonth() - 6);
  return d;
}

function shortenFacilityName(name: string): string {
  if (name === 'คลังอุปกรณ์ รพ.ดอนพุด') return 'รพ.ดอนพุด';
  if (name === 'ศูนย์สุขภาพชุมชนดอนพุด') return 'ศสช.ดอนพุด';
  return name.replace('คลังอุปกรณ์ ', '');
}

const PERIOD_LABEL: Record<FacilityPeriod, string> = {
  all: 'ทั้งหมดสะสม',
  '6m': '6 เดือนล่าสุด',
  '90d': '90 วันล่าสุด',
  '30d': '30 วันล่าสุด',
};

export const FacilityLoanChart: React.FC<FacilityLoanChartProps> = ({
  loans,
  equipment,
  systemSettings = DEFAULT_SYSTEM_SETTINGS,
  onOpenNewLoan,
  onNavigateTab,
}) => {
  const [period, setPeriod] = useState<FacilityPeriod>('all');
  const [viewMode, setViewMode] = useState<FacilityViewMode>('status');
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);

  const stats = useMemo(() => {
    const cutoff = getCutoffDate(period);

    const equipById = new Map<string, MedicalEquipment>();
    const equipByCode = new Map<string, MedicalEquipment>();
    equipment.forEach((eq) => {
      equipById.set(eq.id, eq);
      equipByCode.set(eq.code.toLowerCase(), eq);
    });

    const facilitySet = new Set<string>(systemSettings.locations || []);
    equipment.forEach((eq) => {
      if (eq.location) facilitySet.add(eq.location);
    });

    const filteredLoans = loans.filter((loan) => {
      if (loan.status === 'rejected') return false;
      if (!cutoff) return true;
      const d = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
      if (!d) return false;
      return d >= cutoff;
    });

    // Map each loan to its source facility
    const loansByFacility = new Map<string, LoanRecord[]>();
    filteredLoans.forEach((loan) => {
      const linkedEquip =
        equipById.get(loan.equipmentId) ||
        equipByCode.get((loan.equipmentCode || '').toLowerCase());
      const facility = linkedEquip?.location || 'ไม่ระบุหน่วยงาน';
      facilitySet.add(facility);
      const list = loansByFacility.get(facility) || [];
      list.push(loan);
      loansByFacility.set(facility, list);
    });

    // Build rows
    const rows = Array.from(facilitySet)
      .filter((fac) => {
        // Keep configured locations or any location with equipment/loans
        if ((systemSettings.locations || []).includes(fac)) return true;
        const hasEquip = equipment.some((e) => e.location === fac);
        const hasLoans = (loansByFacility.get(fac)?.length || 0) > 0;
        return hasEquip || hasLoans;
      })
      .map((facility) => {
        const facLoans = loansByFacility.get(facility) || [];
        const activeCount = facLoans.filter(
          (l) => l.status === 'delivered' || l.status === 'approved'
        ).length;
        const returnedCount = facLoans.filter((l) => l.status === 'returned').length;
        const pendingCount = facLoans.filter((l) => l.status === 'pending_approval').length;
        const totalLoans = facLoans.length;

        const facEquip = equipment.filter((e) => e.location === facility);
        const stockTotal = facEquip.length;
        const stockAvailable = facEquip.filter((e) => e.status === 'available').length;
        const stockBorrowed = facEquip.filter((e) => e.status === 'borrowed').length;

        // Top category borrowed from this facility
        const catCounts = new Map<string, number>();
        facLoans.forEach((l) => {
          if (l.category) {
            catCounts.set(l.category, (catCounts.get(l.category) || 0) + 1);
          }
        });
        let topCategory: string | null = null;
        let topCatCount = 0;
        catCounts.forEach((cnt, cat) => {
          if (cnt > topCatCount) {
            topCatCount = cnt;
            topCategory = cat;
          }
        });

        const utilizationPct =
          stockTotal > 0 ? Math.round((stockBorrowed / stockTotal) * 100) : 0;

        return {
          facility,
          shortName: shortenFacilityName(facility),
          totalLoans,
          activeCount,
          returnedCount,
          pendingCount,
          stockTotal,
          stockAvailable,
          stockBorrowed,
          utilizationPct,
          topCategory,
          sharePct: 0,
        };
      });

    const totalNetworkLoans = rows.reduce((sum, r) => sum + r.totalLoans, 0);
    const totalNetworkActive = rows.reduce((sum, r) => sum + r.activeCount, 0);

    rows.forEach((r) => {
      r.sharePct =
        totalNetworkLoans > 0 ? Math.round((r.totalLoans / totalNetworkLoans) * 100) : 0;
    });

    rows.sort((a, b) => {
      if (b.totalLoans !== a.totalLoans) return b.totalLoans - a.totalLoans;
      if (b.stockTotal !== a.stockTotal) return b.stockTotal - a.stockTotal;
      return a.facility.localeCompare(b.facility, 'th');
    });

    const maxVal = Math.max(
      4,
      ...rows.map((r) =>
        viewMode === 'status' ? r.totalLoans : Math.max(r.totalLoans, r.stockTotal)
      )
    );
    const step = maxVal <= 4 ? 1 : Math.ceil(maxVal / 4);
    const yMax = step * 4;
    const ticks = [0, step, step * 2, step * 3, yMax];

    const topFacility = rows.find((r) => r.totalLoans > 0) ?? null;
    const highestUtilizationFacility =
      [...rows]
        .filter((r) => r.stockTotal > 0 && r.utilizationPct > 0)
        .sort((a, b) => b.utilizationPct - a.utilizationPct)[0] ?? null;

    return {
      rows,
      totalNetworkLoans,
      totalNetworkActive,
      yMax,
      ticks,
      topFacility,
      highestUtilizationFacility,
    };
  }, [loans, equipment, systemSettings.locations, period, viewMode]);

  const activeRow = useMemo(() => {
    if (selectedFacility) {
      const found = stats.rows.find((r) => r.facility === selectedFacility);
      if (found) return found;
    }
    return stats.rows[0] ?? null;
  }, [selectedFacility, stats.rows]);

  // SVG chart dimensions
  const svgWidth = Math.max(560, stats.rows.length * 88);
  const svgHeight = 266;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 52;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const facCount = Math.max(1, stats.rows.length);
  const slotW = plotW / facCount;
  const singleBarW = Math.min(28, Math.max(16, Math.floor(slotW * 0.42)));
  const groupedBarW = Math.min(18, Math.max(10, Math.floor(slotW * 0.28)));
  const barGap = 4;

  return (
    <section
      aria-label="กราฟสถิติจำนวนการยืมอุปกรณ์แยกตามหน่วยงานหรือ รพ.สต. ในเครือข่ายอำเภอดอนพุด"
      className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-base font-['Prompt']">
              สถิติการยืมอุปกรณ์แยกตามหน่วยงาน / รพ.สต. เครือข่ายอำเภอดอนพุด
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              เปรียบเทียบปริมาณการให้บริการยืม-คืน และสัดส่วนครุภัณฑ์ในแต่ละหน่วยบริการ ({stats.rows.length} แห่ง)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Period Controls */}
          <div
            role="group"
            aria-label="ช่วงเวลาสถิติหน่วยงาน"
            className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl"
          >
            {(['all', '6m', '90d', '30d'] as FacilityPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                  period === p
                    ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p === 'all'
                  ? 'ทั้งหมด'
                  : p === '6m'
                    ? '6 เดือน'
                    : p === '90d'
                      ? '90 วัน'
                      : '30 วัน'}
              </button>
            ))}
          </div>

          {/* Mode Toggle */}
          <div
            role="group"
            aria-label="มุมมองกราฟหน่วยงาน"
            className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setViewMode('status')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                viewMode === 'status'
                  ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>สถานะยืม-คืน</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('capacity')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                viewMode === 'capacity'
                  ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>เทียบคลังอุปกรณ์</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Network KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-3.5 border-y border-slate-100 text-xs">
        <div>
          <span className="text-slate-500">ยอดยืมรวมทั้งเครือข่าย ({PERIOD_LABEL[period]})</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
              {stats.totalNetworkLoans}
            </span>
            <span className="text-slate-500">ครั้ง</span>
            <span className="text-slate-400 font-mono tabular-nums">
              · กำลังยืม {stats.totalNetworkActive} ราย
            </span>
          </div>
        </div>

        <div className="md:border-l md:border-slate-100 md:pl-4">
          <span className="text-slate-500">หน่วยงานที่ให้บริการยืมสูงสุด</span>
          <div className="mt-1 flex items-baseline gap-2 flex-wrap">
            {stats.topFacility ? (
              <>
                <span className="text-sm font-semibold text-teal-800 truncate max-w-[210px]">
                  {stats.topFacility.facility}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {stats.topFacility.totalLoans} ครั้ง ({stats.topFacility.sharePct}%)
                </span>
              </>
            ) : (
              <span className="text-slate-400">ยังไม่มีรายการยืมในช่วงเวลานี้</span>
            )}
          </div>
        </div>

        <div className="md:border-l md:border-slate-100 md:pl-4">
          <span className="text-slate-500">อัตราการใช้งานคลังสูงสุดในเครือข่าย</span>
          <div className="mt-1 flex items-baseline gap-2 flex-wrap">
            {stats.highestUtilizationFacility ? (
              <>
                <span className="text-sm font-semibold text-slate-900 truncate max-w-[210px]">
                  {stats.highestUtilizationFacility.facility}
                </span>
                <span className="font-mono tabular-nums text-sky-700 font-semibold">
                  {stats.highestUtilizationFacility.utilizationPct}% (
                  {stats.highestUtilizationFacility.stockBorrowed}/
                  {stats.highestUtilizationFacility.stockTotal} ชิ้น)
                </span>
              </>
            ) : (
              <span className="text-slate-500">อุปกรณ์ทุกหน่วยบริการยังว่างในคลัง</span>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: SVG Bar Chart (7 cols) */}
        <div className="xl:col-span-7 space-y-3">
          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            {viewMode === 'status' ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                  กำลังใช้งาน/รอส่งมอบ
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                  รับคืนแล้ว
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
                  รออนุมัติ
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                  จำนวนการยืม (ครั้ง)
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
                  อุปกรณ์ในคลัง (ชิ้น)
                </span>
              </div>
            )}
            <span className="text-[11px] text-slate-400">
              คลิกที่แท่งกราฟเพื่อดูสรุปของ รพ.สต.
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[520px]">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto select-none"
                role="img"
                aria-label="กราฟแท่งแสดงจำนวนการยืมอุปกรณ์แยกตามหน่วยงานหรือ รพ.สต."
              >
                {/* Y-axis Gridlines */}
                {stats.ticks.map((tick) => {
                  const yPos = padTop + plotH - (tick / stats.yMax) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={yPos}
                        x2={svgWidth - padRight}
                        y2={yPos}
                        stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                        strokeDasharray={tick === 0 ? undefined : '3 3'}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* Bars per Facility */}
                {stats.rows.map((row, idx) => {
                  const centerX = padLeft + idx * slotW + slotW / 2;
                  const isSelected = activeRow?.facility === row.facility;

                  if (viewMode === 'status') {
                    const barX = centerX - singleBarW / 2;
                    const activeH = (row.activeCount / stats.yMax) * plotH;
                    const returnedH = (row.returnedCount / stats.yMax) * plotH;
                    const pendingH = (row.pendingCount / stats.yMax) * plotH;
                    const totalH = activeH + returnedH + pendingH;

                    const activeY = padTop + plotH - activeH;
                    const returnedY = activeY - returnedH;
                    const pendingY = returnedY - pendingH;

                    return (
                      <g
                        key={row.facility}
                        className="cursor-pointer"
                        onMouseEnter={() => setSelectedFacility(row.facility)}
                        onClick={() => setSelectedFacility(row.facility)}
                      >
                        <rect
                          x={padLeft + idx * slotW + 3}
                          y={padTop - 4}
                          width={Math.max(14, slotW - 6)}
                          height={plotH + padBottom}
                          rx={8}
                          fill={isSelected ? '#f8fafc' : 'transparent'}
                          stroke={isSelected ? '#e2e8f0' : 'transparent'}
                        />

                        {row.totalLoans === 0 ? (
                          <rect
                            x={barX}
                            y={padTop + plotH - 2}
                            width={singleBarW}
                            height={2}
                            rx={1}
                            fill="#e2e8f0"
                          />
                        ) : (
                          <>
                            {row.activeCount > 0 && (
                              <rect
                                x={barX}
                                y={activeY}
                                width={singleBarW}
                                height={Math.max(2, activeH)}
                                rx={row.returnedCount === 0 && row.pendingCount === 0 ? 4 : 0}
                                fill="#0f766e"
                              />
                            )}
                            {row.returnedCount > 0 && (
                              <rect
                                x={barX}
                                y={returnedY}
                                width={singleBarW}
                                height={Math.max(2, returnedH)}
                                rx={row.pendingCount === 0 ? 4 : 0}
                                fill="#10b981"
                              />
                            )}
                            {row.pendingCount > 0 && (
                              <rect
                                x={barX}
                                y={pendingY}
                                width={singleBarW}
                                height={Math.max(2, pendingH)}
                                rx={4}
                                fill="#fbbf24"
                              />
                            )}
                            <text
                              x={centerX}
                              y={padTop + plotH - totalH - 5}
                              textAnchor="middle"
                              className="fill-teal-800 text-[10px] font-mono font-semibold"
                            >
                              {row.totalLoans}
                            </text>
                          </>
                        )}

                        <text
                          x={centerX}
                          y={padTop + plotH + 17}
                          textAnchor="middle"
                          className={`text-[10px] ${
                            isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-600'
                          }`}
                        >
                          {row.shortName}
                        </text>
                        <text
                          x={centerX}
                          y={padTop + plotH + 31}
                          textAnchor="middle"
                          className="fill-slate-400 text-[9px] font-mono"
                        >
                          {row.sharePct}%
                        </text>
                      </g>
                    );
                  }

                  // Capacity grouped bars
                  const loanX = centerX - groupedBarW - barGap / 2;
                  const stockX = centerX + barGap / 2;
                  const loanH =
                    row.totalLoans > 0
                      ? Math.max(4, (row.totalLoans / stats.yMax) * plotH)
                      : 0;
                  const stockH =
                    row.stockTotal > 0
                      ? Math.max(4, (row.stockTotal / stats.yMax) * plotH)
                      : 0;
                  const loanY = padTop + plotH - loanH;
                  const stockY = padTop + plotH - stockH;

                  return (
                    <g
                      key={row.facility}
                      className="cursor-pointer"
                      onMouseEnter={() => setSelectedFacility(row.facility)}
                      onClick={() => setSelectedFacility(row.facility)}
                    >
                      <rect
                        x={padLeft + idx * slotW + 3}
                        y={padTop - 4}
                        width={Math.max(14, slotW - 6)}
                        height={plotH + padBottom}
                        rx={8}
                        fill={isSelected ? '#f8fafc' : 'transparent'}
                        stroke={isSelected ? '#e2e8f0' : 'transparent'}
                      />

                      {row.totalLoans > 0 ? (
                        <rect
                          x={loanX}
                          y={loanY}
                          width={groupedBarW}
                          height={loanH}
                          rx={4}
                          fill={isSelected ? '#115e59' : '#0f766e'}
                        />
                      ) : (
                        <rect
                          x={loanX}
                          y={padTop + plotH - 2}
                          width={groupedBarW}
                          height={2}
                          rx={1}
                          fill="#e2e8f0"
                        />
                      )}

                      {row.stockTotal > 0 ? (
                        <rect
                          x={stockX}
                          y={stockY}
                          width={groupedBarW}
                          height={stockH}
                          rx={4}
                          fill={isSelected ? '#94a3b8' : '#cbd5e1'}
                        />
                      ) : (
                        <rect
                          x={stockX}
                          y={padTop + plotH - 2}
                          width={groupedBarW}
                          height={2}
                          rx={1}
                          fill="#e2e8f0"
                        />
                      )}

                      {row.totalLoans > 0 && (
                        <text
                          x={loanX + groupedBarW / 2}
                          y={loanY - 5}
                          textAnchor="middle"
                          className="fill-teal-800 text-[10px] font-mono font-semibold"
                        >
                          {row.totalLoans}
                        </text>
                      )}
                      {row.stockTotal > 0 && (
                        <text
                          x={stockX + groupedBarW / 2}
                          y={stockY - 5}
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px] font-mono"
                        >
                          {row.stockTotal}
                        </text>
                      )}

                      <text
                        x={centerX}
                        y={padTop + plotH + 17}
                        textAnchor="middle"
                        className={`text-[10px] ${
                          isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-600'
                        }`}
                      >
                        {row.shortName}
                      </text>
                      <text
                        x={centerX}
                        y={padTop + plotH + 31}
                        textAnchor="middle"
                        className="fill-slate-400 text-[9px] font-mono"
                      >
                        {row.utilizationPct}% ใช้
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {stats.totalNetworkLoans === 0 && (
            <div className="py-3 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>ยังไม่มีรายการยืมอุปกรณ์จากหน่วยบริการในช่วงเวลา {PERIOD_LABEL[period]}</span>
              {onOpenNewLoan && (
                <button
                  type="button"
                  onClick={onOpenNewLoan}
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                >
                  ยื่นคำขอยืมอุปกรณ์ <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Facility Detail & Ranking Table (5 cols) */}
        <div className="xl:col-span-5 xl:border-l xl:border-slate-100 xl:pl-6 space-y-4">
          {activeRow && (
            <div className="space-y-3 pb-3 border-b border-slate-100">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-teal-600" />
                    <span>หน่วยบริการที่เลือก</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 font-['Prompt'] truncate">
                    {activeRow.facility}
                  </h4>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-teal-800 shrink-0">
                  สัดส่วน {activeRow.sharePct}%
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">ยอดยืมสะสม</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {activeRow.totalLoans} ครั้ง
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono tabular-nums">
                    รออนุมัติ {activeRow.pendingCount}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">กำลังใช้งาน/คืนแล้ว</span>
                  <span className="font-mono tabular-nums font-bold text-teal-800 text-sm">
                    {activeRow.activeCount} / {activeRow.returnedCount}
                  </span>
                  <span className="text-[11px] text-slate-400 block">ราย / ครั้ง</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">คลังว่าง / ทั้งหมด</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {activeRow.stockAvailable}/{activeRow.stockTotal} ชิ้น
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono tabular-nums">
                    ใช้งาน {activeRow.utilizationPct}%
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                <span className="truncate max-w-[230px]">
                  หมวดที่ยืมบ่อย:{' '}
                  <strong className="text-slate-700">
                    {activeRow.topCategory || '-'}
                  </strong>
                </span>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('equipment')}
                    className="inline-flex items-center gap-1 text-teal-700 hover:underline font-semibold shrink-0"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>ดูคลังอุปกรณ์</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200 text-[11px]">
                  <th className="py-1.5 text-left font-medium">หน่วยงาน / รพ.สต.</th>
                  <th className="py-1.5 text-right font-medium">ยืม (ครั้ง)</th>
                  <th className="py-1.5 text-right font-medium">กำลังยืม</th>
                  <th className="py-1.5 text-right font-medium">คลัง (ว่าง/รวม)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.rows.map((row, idx) => {
                  const isSelected = activeRow?.facility === row.facility;
                  return (
                    <tr
                      key={row.facility}
                      onClick={() => setSelectedFacility(row.facility)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-teal-50/60 font-medium' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 pr-2 text-slate-800">
                        <span className="font-mono tabular-nums text-slate-400 mr-1.5">
                          {idx + 1}.
                        </span>
                        <span title={row.facility}>{row.shortName}</span>
                      </td>
                      <td className="py-2 px-1 text-right font-mono tabular-nums font-semibold text-teal-800">
                        {row.totalLoans}
                      </td>
                      <td className="py-2 px-1 text-right font-mono tabular-nums text-slate-600">
                        {row.activeCount}
                      </td>
                      <td className="py-2 pl-1 text-right font-mono tabular-nums text-slate-600">
                        {row.stockAvailable}/{row.stockTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
