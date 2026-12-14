import React, { useMemo, useState } from 'react';
import {
  EquipmentCategory,
  LoanRecord,
  MedicalEquipment,
} from '../types';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  Package,
} from 'lucide-react';

interface CategoryDemandChartProps {
  loans: LoanRecord[];
  equipment: MedicalEquipment[];
  onOpenNewLoan?: () => void;
  onNavigateTab?: (tab: 'overview' | 'loans' | 'equipment' | 'new_loan' | 'audit') => void;
}

type DemandPeriod = 'all' | '6m' | '90d' | '30d';
type DemandChartView = 'bar' | 'donut';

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
  'อุปกรณ์ออกซิเจน': 'ออกซิเจน',
  'ที่นอนลมป้องกันแผลกดทับ': 'ที่นอนลมฯ',
  'รถเข็นผู้ป่วย (Wheelchair)': 'รถเข็น',
  'เครื่องดูดเสมหะ': 'ดูดเสมหะ',
  'อุปกรณ์ช่วยเดิน/พยุงตัว': 'ช่วยเดิน',
  'สุขภัณฑ์และเก้าอี้นั่งถ่าย': 'เก้าอี้นั่งถ่าย',
  'อุปกรณ์อื่นๆ': 'อื่นๆ',
};

const DONUT_PALETTE = [
  '#0f766e', // teal-700
  '#0284c7', // sky-600
  '#10b981', // emerald-500
  '#d97706', // amber-600
  '#6366f1', // indigo-500
  '#0d9488', // teal-600
  '#64748b', // slate-500
  '#94a3b8', // slate-400
];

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

function getCutoffDate(period: DemandPeriod): Date | null {
  if (period === 'all') return null;
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === '30d') {
    d.setDate(d.getDate() - 30);
  } else if (period === '90d') {
    d.setDate(d.getDate() - 90);
  } else if (period === '6m') {
    d.setMonth(d.getMonth() - 6);
  }
  return d;
}

const PERIOD_LABELS: Record<DemandPeriod, string> = {
  all: 'ทั้งหมดสะสม',
  '6m': '6 เดือนล่าสุด',
  '90d': '90 วันล่าสุด',
  '30d': '30 วันล่าสุด',
};

export const CategoryDemandChart: React.FC<CategoryDemandChartProps> = ({
  loans,
  equipment,
  onOpenNewLoan,
  onNavigateTab,
}) => {
  const [period, setPeriod] = useState<DemandPeriod>('all');
  const [chartView, setChartView] = useState<DemandChartView>('bar');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const analysis = useMemo(() => {
    const cutoff = getCutoffDate(period);

    const filteredLoans = loans.filter((loan) => {
      if (!cutoff) return true;
      const d = parseDateSafe(loan.deliveryDate || loan.requestDate || loan.createdAt);
      if (!d) return false;
      return d >= cutoff;
    });

    const categorySet = new Set<string>(ALL_CATEGORIES);
    equipment.forEach((e) => categorySet.add(e.category));
    filteredLoans.forEach((l) => {
      if (l.category) categorySet.add(l.category);
    });

    const rows = Array.from(categorySet).map((category) => {
      const catLoansAll = filteredLoans.filter((l) => l.category === category);
      const validLoans = catLoansAll.filter((l) => l.status !== 'rejected');
      const rejectedCount = catLoansAll.filter((l) => l.status === 'rejected').length;

      const activeCount = validLoans.filter(
        (l) => l.status === 'delivered' || l.status === 'approved'
      ).length;
      const pendingCount = validLoans.filter((l) => l.status === 'pending_approval').length;
      const returnedCount = validLoans.filter((l) => l.status === 'returned').length;
      const demandCount = validLoans.length;

      // Calculate average duration in days for returned loans
      let durationSum = 0;
      let durationSamples = 0;
      validLoans.forEach((l) => {
        if (l.status === 'returned' && l.returnDate) {
          const start = parseDateSafe(l.deliveryDate || l.requestDate || l.createdAt);
          const end = parseDateSafe(l.returnDate);
          if (start && end && end >= start) {
            const days = Math.max(
              1,
              Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
            );
            durationSum += days;
            durationSamples += 1;
          }
        }
      });
      const avgDays = durationSamples > 0 ? Math.round(durationSum / durationSamples) : null;

      // Equipment stock in this category
      const catEquip = equipment.filter((e) => e.category === category);
      const stockTotal = catEquip.length;
      const stockAvailable = catEquip.filter((e) => e.status === 'available').length;
      const stockBorrowed = catEquip.filter((e) => e.status === 'borrowed').length;
      const stockMaintenance = catEquip.filter((e) => e.status === 'maintenance').length;
      const utilizationPct =
        stockTotal > 0 ? Math.round((stockBorrowed / stockTotal) * 100) : 0;

      // Determine capacity pressure state (with explicit label for accessibility)
      let supplyStatus: 'strained' | 'high' | 'adequate' = 'adequate';
      if (
        (stockTotal === 0 && demandCount > 0) ||
        (stockAvailable === 0 && (demandCount > 0 || stockBorrowed > 0)) ||
        utilizationPct >= 85
      ) {
        supplyStatus = 'strained';
      } else if (utilizationPct >= 60 || pendingCount > 0) {
        supplyStatus = 'high';
      }

      return {
        category,
        shortLabel: CATEGORY_SHORT_LABEL[category] || category,
        demandCount,
        rejectedCount,
        activeCount,
        pendingCount,
        returnedCount,
        avgDays,
        stockTotal,
        stockAvailable,
        stockBorrowed,
        stockMaintenance,
        utilizationPct,
        supplyStatus,
        sharePct: 0,
      };
    });

    const totalDemand = rows.reduce((sum, r) => sum + r.demandCount, 0);
    const totalRejected = rows.reduce((sum, r) => sum + r.rejectedCount, 0);

    rows.forEach((r) => {
      r.sharePct = totalDemand > 0 ? Math.round((r.demandCount / totalDemand) * 100) : 0;
    });

    rows.sort((a, b) => {
      if (b.demandCount !== a.demandCount) return b.demandCount - a.demandCount;
      if (b.utilizationPct !== a.utilizationPct) return b.utilizationPct - a.utilizationPct;
      return b.stockTotal - a.stockTotal;
    });

    const maxScaleValue = Math.max(
      4,
      ...rows.map((r) => Math.max(r.demandCount, r.stockTotal))
    );
    const step = maxScaleValue <= 4 ? 1 : Math.ceil(maxScaleValue / 4);
    const yMax = step * 4;
    const ticks = [0, step, step * 2, step * 3, yMax];

    const topCategory = rows.find((r) => r.demandCount > 0) ?? null;
    const strainedCategories = rows.filter((r) => r.supplyStatus === 'strained');

    return {
      rows,
      totalDemand,
      totalRejected,
      yMax,
      ticks,
      topCategory,
      strainedCategories,
    };
  }, [loans, equipment, period]);

  const activeRow = useMemo(() => {
    if (selectedCategory) {
      const found = analysis.rows.find((r) => r.category === selectedCategory);
      if (found) return found;
    }
    return analysis.rows[0] ?? null;
  }, [selectedCategory, analysis.rows]);

  // SVG vertical grouped bar chart dimensions
  const svgWidth = 680;
  const svgHeight = 276;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 56;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const catCount = Math.max(1, analysis.rows.length);
  const slotW = plotW / catCount;
  const barW = Math.min(20, Math.max(10, Math.floor(slotW * 0.28)));
  const barGap = 4;

  // Donut chart segments
  const donutSegments = useMemo(() => {
    const radius = 78;
    const circumference = 2 * Math.PI * radius;
    const nonZero = analysis.rows.filter((r) => r.demandCount > 0);
    let cumulative = 0;

    return nonZero.map((row, idx) => {
      const fraction = analysis.totalDemand > 0 ? row.demandCount / analysis.totalDemand : 0;
      const strokeLength = fraction * circumference;
      const offset = -cumulative * circumference;
      cumulative += fraction;
      return {
        ...row,
        color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
        strokeLength,
        offset,
        circumference,
        radius,
      };
    });
  }, [analysis.rows, analysis.totalDemand]);

  return (
    <section
      aria-label="กราฟสถิติจำนวนการยืมอุปกรณ์การแพทย์แยกตามประเภทอุปกรณ์"
      className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
            <TrendingUp className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-base font-['Prompt']">
              สถิติจำนวนการยืมอุปกรณ์การแพทย์แยกตามประเภท
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              วิเคราะห์ความต้องการใช้งานจริงเปรียบเทียบกับจำนวนครุภัณฑ์ในคลัง เพื่อประกอบการจัดสรรและจัดหาอุปกรณ์เพิ่ม
            </p>
          </div>
        </div>

        {/* Interactive Filter & View Switcher */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Period Filter */}
          <div
            role="group"
            aria-label="ช่วงเวลาวิเคราะห์"
            className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl"
          >
            {(['all', '6m', '90d', '30d'] as DemandPeriod[]).map((p) => (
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

          {/* Chart Type Toggle */}
          <div
            role="group"
            aria-label="รูปแบบกราฟ"
            className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setChartView('bar')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                chartView === 'bar'
                  ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>กราฟแท่ง</span>
            </button>
            <button
              type="button"
              onClick={() => setChartView('donut')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition ${
                chartView === 'donut'
                  ? 'bg-white text-teal-800 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>สัดส่วน</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Demand KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-3.5 border-y border-slate-100 text-xs">
        <div>
          <span className="text-slate-500">ยอดความต้องการยืม ({PERIOD_LABELS[period]})</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
              {analysis.totalDemand}
            </span>
            <span className="text-slate-500">ครั้ง</span>
            {analysis.totalRejected > 0 && (
              <span className="text-slate-400 font-mono tabular-nums">
                · ไม่ผ่านอนุมัติ {analysis.totalRejected}
              </span>
            )}
          </div>
        </div>

        <div className="md:border-l md:border-slate-100 md:pl-4">
          <span className="text-slate-500">ประเภทที่มีความต้องการสูงสุด</span>
          <div className="mt-1 flex items-baseline gap-2 flex-wrap">
            {analysis.topCategory ? (
              <>
                <span className="text-sm font-semibold text-teal-800 truncate max-w-[220px]">
                  {analysis.topCategory.category}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {analysis.topCategory.demandCount} ครั้ง ({analysis.topCategory.sharePct}%)
                </span>
              </>
            ) : (
              <span className="text-slate-400">ยังไม่มีรายการยืมในช่วงนี้</span>
            )}
          </div>
        </div>

        <div className="md:border-l md:border-slate-100 md:pl-4">
          <span className="text-slate-500">สถานะความเพียงพอของคลังอุปกรณ์</span>
          <div className="mt-1 flex items-center gap-1.5">
            {analysis.strainedCategories.length > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-semibold text-amber-800 truncate">
                  ตึงตัว {analysis.strainedCategories.length} หมวด (เช่น{' '}
                  {analysis.strainedCategories[0].shortLabel})
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold text-emerald-800">
                  คลังอุปกรณ์พร้อมรองรับทุกหมวด
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main 2-Column Analytics Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Visualization Canvas (7 cols) */}
        <div className="xl:col-span-7 space-y-3">
          {chartView === 'bar' ? (
            <>
              {/* Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                    จำนวนการยืม (ครั้ง)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
                    จำนวนครุภัณฑ์ในคลัง (ชิ้น)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  คลิกหรือชี้ที่แท่งกราฟเพื่อดูรายละเอียดความต้องการ
                </span>
              </div>

              {/* Vertical Grouped SVG Bar Chart */}
              <div className="overflow-x-auto">
                <div className="min-w-[520px]">
                  <svg
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className="w-full h-auto select-none"
                    role="img"
                    aria-label="กราฟแท่งเปรียบเทียบจำนวนการยืมกับจำนวนอุปกรณ์ในคลังแยกตามประเภท"
                  >
                    {/* Y-Axis Gridlines */}
                    {analysis.ticks.map((tick) => {
                      const yPos = padTop + plotH - (tick / analysis.yMax) * plotH;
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

                    {/* Category Bars */}
                    {analysis.rows.map((row, idx) => {
                      const centerX = padLeft + idx * slotW + slotW / 2;
                      const demandX = centerX - barW - barGap / 2;
                      const stockX = centerX + barGap / 2;

                      const demandH =
                        row.demandCount > 0
                          ? Math.max(4, (row.demandCount / analysis.yMax) * plotH)
                          : 0;
                      const stockH =
                        row.stockTotal > 0
                          ? Math.max(4, (row.stockTotal / analysis.yMax) * plotH)
                          : 0;

                      const demandY = padTop + plotH - demandH;
                      const stockY = padTop + plotH - stockH;
                      const isSelected = activeRow?.category === row.category;

                      const demandFill =
                        row.supplyStatus === 'strained'
                          ? '#d97706'
                          : isSelected
                            ? '#115e59'
                            : '#0f766e';

                      return (
                        <g
                          key={row.category}
                          className="cursor-pointer"
                          onMouseEnter={() => setSelectedCategory(row.category)}
                          onClick={() => setSelectedCategory(row.category)}
                        >
                          {/* Slot Highlight */}
                          <rect
                            x={padLeft + idx * slotW + 3}
                            y={padTop - 4}
                            width={Math.max(14, slotW - 6)}
                            height={plotH + padBottom}
                            rx={8}
                            fill={isSelected ? '#f8fafc' : 'transparent'}
                            stroke={isSelected ? '#e2e8f0' : 'transparent'}
                          />

                          {/* Demand Bar */}
                          {row.demandCount > 0 ? (
                            <rect
                              x={demandX}
                              y={demandY}
                              width={barW}
                              height={demandH}
                              rx={4}
                              fill={demandFill}
                              className="transition-all duration-200"
                            />
                          ) : (
                            <rect
                              x={demandX}
                              y={padTop + plotH - 2}
                              width={barW}
                              height={2}
                              rx={1}
                              fill="#e2e8f0"
                            />
                          )}

                          {/* Stock Bar */}
                          {row.stockTotal > 0 ? (
                            <rect
                              x={stockX}
                              y={stockY}
                              width={barW}
                              height={stockH}
                              rx={4}
                              fill={isSelected ? '#94a3b8' : '#cbd5e1'}
                              className="transition-all duration-200"
                            />
                          ) : (
                            <rect
                              x={stockX}
                              y={padTop + plotH - 2}
                              width={barW}
                              height={2}
                              rx={1}
                              fill="#e2e8f0"
                            />
                          )}

                          {/* Numeric Labels */}
                          {row.demandCount > 0 && (
                            <text
                              x={demandX + barW / 2}
                              y={demandY - 5}
                              textAnchor="middle"
                              className={`text-[10px] font-mono font-semibold ${
                                row.supplyStatus === 'strained'
                                  ? 'fill-amber-700'
                                  : 'fill-teal-800'
                              }`}
                            >
                              {row.demandCount}
                            </text>
                          )}
                          {row.stockTotal > 0 && (
                            <text
                              x={stockX + barW / 2}
                              y={stockY - 5}
                              textAnchor="middle"
                              className="fill-slate-500 text-[10px] font-mono"
                            >
                              {row.stockTotal}
                            </text>
                          )}

                          {/* Category Short Label */}
                          <text
                            x={centerX}
                            y={padTop + plotH + 17}
                            textAnchor="middle"
                            className={`text-[10px] ${
                              isSelected
                                ? 'fill-slate-900 font-semibold'
                                : 'fill-slate-600'
                            }`}
                          >
                            {row.shortLabel}
                          </text>

                          {/* Share % Sub-label */}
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
                    })}
                  </svg>
                </div>
              </div>
            </>
          ) : (
            /* Donut Share View */
            <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
              <div className="relative shrink-0">
                <svg
                  width={210}
                  height={210}
                  viewBox="0 0 210 210"
                  role="img"
                  aria-label="กราฟวงกลมแสดงสัดส่วนการยืมอุปกรณ์การแพทย์แยกตามประเภท"
                >
                  <circle
                    cx={105}
                    cy={105}
                    r={78}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth={26}
                  />
                  {donutSegments.map((seg) => {
                    const isSelected = activeRow?.category === seg.category;
                    return (
                      <circle
                        key={seg.category}
                        cx={105}
                        cy={105}
                        r={seg.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isSelected ? 30 : 25}
                        strokeDasharray={`${seg.strokeLength} ${seg.circumference}`}
                        strokeDashoffset={seg.offset}
                        transform="rotate(-90 105 105)"
                        className="cursor-pointer transition-all duration-200"
                        onMouseEnter={() => setSelectedCategory(seg.category)}
                        onClick={() => setSelectedCategory(seg.category)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                  <span className="text-[11px] text-slate-500 truncate max-w-[110px]">
                    {activeRow && activeRow.demandCount > 0
                      ? activeRow.shortLabel
                      : 'รวมทั้งหมด'}
                  </span>
                  <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                    {activeRow && activeRow.demandCount > 0
                      ? `${activeRow.sharePct}%`
                      : analysis.totalDemand}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {activeRow && activeRow.demandCount > 0
                      ? `${activeRow.demandCount} ครั้ง`
                      : 'ครั้ง'}
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-1.5">
                {analysis.totalDemand === 0 ? (
                  <p className="text-xs text-slate-500">
                    ยังไม่มีข้อมูลการยืมอุปกรณ์ในช่วงเวลาที่เลือก
                  </p>
                ) : (
                  donutSegments.map((seg) => {
                    const isSelected = activeRow?.category === seg.category;
                    return (
                      <button
                        key={seg.category}
                        type="button"
                        onClick={() => setSelectedCategory(seg.category)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition ${
                          isSelected
                            ? 'bg-slate-100 font-semibold text-slate-900'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="truncate">{seg.category}</span>
                        </span>
                        <span className="font-mono tabular-nums shrink-0 text-slate-800">
                          {seg.demandCount} ({seg.sharePct}%)
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {analysis.totalDemand === 0 && (
            <div className="py-3 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>ยังไม่มีรายการยืมอุปกรณ์ในช่วงเวลา {PERIOD_LABELS[period]}</span>
              {onOpenNewLoan && (
                <button
                  type="button"
                  onClick={onOpenNewLoan}
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                >
                  ยื่นขอยืมอุปกรณ์ <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Selected Category Insight & Ranked Demand Table (5 cols) */}
        <div className="xl:col-span-5 xl:border-l xl:border-slate-100 xl:pl-6 space-y-4">
          {activeRow && (
            <div className="space-y-3 pb-3 border-b border-slate-100">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-500">
                    รายละเอียดประเภทอุปกรณ์ที่เลือก
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 font-['Prompt'] truncate">
                    {activeRow.category}
                  </h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${
                    activeRow.supplyStatus === 'strained'
                      ? 'text-amber-700'
                      : activeRow.supplyStatus === 'high'
                        ? 'text-sky-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {activeRow.supplyStatus === 'strained' ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>ตึงตัว / ควรจัดหาเพิ่ม</span>
                    </>
                  ) : activeRow.supplyStatus === 'high' ? (
                    <>
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>ใช้งานหนาแน่น</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>คลังเพียงพอ</span>
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">จำนวนยืมทั้งหมด</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {activeRow.demandCount} ครั้ง
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono tabular-nums">
                    สัดส่วน {activeRow.sharePct}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">คงคลังว่าง / ทั้งหมด</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {activeRow.stockAvailable}/{activeRow.stockTotal} ชิ้น
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono tabular-nums">
                    ใช้งาน {activeRow.utilizationPct}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">ระยะเวลายืมเฉลี่ย</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {activeRow.avgDays !== null ? `${activeRow.avgDays} วัน` : '-'}
                  </span>
                  <span className="text-[11px] text-slate-400 block font-mono tabular-nums">
                    คืนแล้ว {activeRow.returnedCount} ครั้ง
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                <span className="font-mono tabular-nums">
                  กำลังยืม {activeRow.activeCount} · รออนุมัติ {activeRow.pendingCount} ·
                  ซ่อมบำรุง {activeRow.stockMaintenance}
                </span>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('equipment')}
                    className="inline-flex items-center gap-1 text-teal-700 hover:underline font-sans font-semibold"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>จัดการคลังหมวดนี้</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Ranked Category Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200 text-[11px]">
                  <th className="py-1.5 text-left font-medium">ประเภทอุปกรณ์</th>
                  <th className="py-1.5 text-right font-medium">ยืม (ครั้ง)</th>
                  <th className="py-1.5 text-right font-medium">สัดส่วน</th>
                  <th className="py-1.5 text-right font-medium">ว่าง/คลัง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysis.rows.map((row, idx) => {
                  const isSelected = activeRow?.category === row.category;
                  return (
                    <tr
                      key={row.category}
                      onClick={() => setSelectedCategory(row.category)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-teal-50/60 font-medium' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 pr-2 text-slate-800">
                        <span className="font-mono tabular-nums text-slate-400 mr-1.5">
                          {idx + 1}.
                        </span>
                        <span title={row.category}>{row.shortLabel}</span>
                      </td>
                      <td className="py-2 px-1 text-right font-mono tabular-nums font-semibold text-teal-800">
                        {row.demandCount}
                      </td>
                      <td className="py-2 px-1 text-right font-mono tabular-nums text-slate-600">
                        {row.sharePct}%
                      </td>
                      <td className="py-2 pl-1 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.supplyStatus === 'strained'
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-600'
                          }
                        >
                          {row.stockAvailable}/{row.stockTotal}
                        </span>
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
