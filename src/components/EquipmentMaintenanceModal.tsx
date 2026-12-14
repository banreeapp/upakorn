import React, { useMemo, useState } from 'react';
import {
  AppUser,
  CalibrationResult,
  CalibrationStatus,
  EquipmentStatus,
  MaintenanceLog,
  MaintenanceType,
  MedicalEquipment,
} from '../types';
import {
  addMaintenanceLog,
  deleteMaintenanceLog,
  getEffectiveCalibrationStatus,
  updateEquipmentCalibrationMeta,
} from '../services/dbService';
import { formatThaiDate } from '../utils/pdpa';
import {
  X,
  Wrench,
  Gauge,
  PlusCircle,
  History,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Trash2,
  Calendar,
  FileCheck2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { EquipmentStatusBadge } from './EquipmentManagement';

interface EquipmentMaintenanceModalProps {
  equipment: MedicalEquipment;
  logs: MaintenanceLog[];
  currentUser: AppUser;
  onClose: () => void;
}

const MAINTENANCE_TYPE_META: Record<
  MaintenanceType,
  { label: string; colorClass: string }
> = {
  calibration: {
    label: 'สอบเทียบ (Calibration)',
    colorClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  preventive: {
    label: 'บำรุงรักษาตามรอบ (PM)',
    colorClass: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  repair: {
    label: 'ซ่อมแซมแก้ไข',
    colorClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  cleaning: {
    label: 'ทำความสะอาด/ฆ่าเชื้อ',
    colorClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  inspection: {
    label: 'ตรวจเช็คสภาพ',
    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const CALIBRATION_RESULT_LABEL: Record<CalibrationResult, string> = {
  passed: 'ผ่านเกณฑ์มาตรฐาน',
  adjusted_passed: 'ปรับเทียบแล้วผ่านเกณฑ์',
  failed: 'ไม่ผ่านเกณฑ์ (งดใช้งาน)',
  not_applicable: 'ไม่เกี่ยวข้อง',
};

export const CalibrationBadge: React.FC<{ status: CalibrationStatus }> = ({ status }) => {
  switch (status) {
    case 'calibrated':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          สอบเทียบแล้ว
        </span>
      );
    case 'due_soon':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
          <Clock className="w-3 h-3 text-amber-600" />
          ใกล้ครบกำหนดสอบเทียบ
        </span>
      );
    case 'overdue':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
          <AlertTriangle className="w-3 h-3 text-rose-600" />
          เกินกำหนด/ต้องสอบเทียบ
        </span>
      );
    case 'not_required':
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
          <ShieldCheck className="w-3 h-3 text-slate-500" />
          ไม่ต้องสอบเทียบ
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
          <Gauge className="w-3 h-3 text-slate-400" />
          ยังไม่บันทึกสอบเทียบ
        </span>
      );
  }
};

function addMonthsToDateStr(baseYmd: string, months: number): string {
  const base = baseYmd ? new Date(baseYmd) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  base.setMonth(base.getMonth() + months);
  return base.toISOString().slice(0, 10);
}

export const EquipmentMaintenanceModal: React.FC<EquipmentMaintenanceModalProps> = ({
  equipment,
  logs,
  currentUser,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'add'>('history');
  const [typeFilter, setTypeFilter] = useState<'all' | MaintenanceType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Add Log Form state
  const todayStr = new Date().toISOString().slice(0, 10);
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>('preventive');
  const [performedDate, setPerformedDate] = useState(todayStr);
  const [performedBy, setPerformedBy] = useState(currentUser.name);
  const [vendorOrUnit, setVendorOrUnit] = useState('งานซ่อมบำรุง รพ.ดอนพุด');
  const [details, setDetails] = useState('');
  const [costInput, setCostInput] = useState('');
  const [calibrationResult, setCalibrationResult] = useState<CalibrationResult>('passed');
  const [certificateNo, setCertificateNo] = useState('');
  const [nextDueDate, setNextDueDate] = useState(() => addMonthsToDateStr(todayStr, 12));
  const [equipmentStatusAfter, setEquipmentStatusAfter] = useState<'' | EquipmentStatus>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const equipmentLogs = useMemo(() => {
    return logs
      .filter((l) => l.equipmentId === equipment.id)
      .sort((a, b) => b.performedDate.localeCompare(a.performedDate));
  }, [logs, equipment.id]);

  const filteredLogs = useMemo(() => {
    if (typeFilter === 'all') return equipmentLogs;
    return equipmentLogs.filter((l) => l.maintenanceType === typeFilter);
  }, [equipmentLogs, typeFilter]);

  const totalMaintenanceCost = useMemo(() => {
    return equipmentLogs.reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
  }, [equipmentLogs]);

  const effectiveCalStatus = getEffectiveCalibrationStatus(equipment);

  const handleToggleNotRequired = async () => {
    setFeedback(null);
    const nextStatus: CalibrationStatus =
      effectiveCalStatus === 'not_required' ? 'untracked' : 'not_required';
    try {
      await updateEquipmentCalibrationMeta(
        equipment.id,
        equipment.code,
        {
          calibrationStatus: nextStatus,
          lastCalibrationDate: equipment.lastCalibrationDate,
          nextCalibrationDate: equipment.nextCalibrationDate,
        },
        currentUser.name
      );
      setFeedback({
        text:
          nextStatus === 'not_required'
            ? 'ตั้งค่าอุปกรณ์นี้เป็น "ไม่ต้องสอบเทียบ (Not Required)" แล้ว'
            : 'เปิดติดตามสถานะการสอบเทียบสำหรับอุปกรณ์นี้แล้ว',
      });
    } catch (err) {
      setFeedback({
        text: 'ไม่สามารถอัปเดตสถานะสอบเทียบได้: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim() || !performedBy.trim() || !performedDate.trim()) {
      setFeedback({ text: 'กรุณากรอกวันที่ ผู้ดำเนินการ และรายละเอียดงานให้ครบถ้วน', isError: true });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const parsedCost = costInput.trim() ? Number(costInput) : undefined;
      const includeCalibration = maintenanceType === 'calibration';

      await addMaintenanceLog(
        {
          equipment,
          maintenanceType,
          performedDate,
          performedBy,
          vendorOrUnit,
          details,
          cost:
            parsedCost !== undefined && Number.isFinite(parsedCost) && parsedCost >= 0
              ? parsedCost
              : undefined,
          calibrationResult: includeCalibration ? calibrationResult : 'not_applicable',
          nextDueDate:
            includeCalibration || maintenanceType === 'preventive' ? nextDueDate : undefined,
          certificateNo: includeCalibration ? certificateNo : undefined,
          equipmentStatusAfter: equipmentStatusAfter || undefined,
        },
        currentUser.name
      );

      setDetails('');
      setCostInput('');
      setCertificateNo('');
      setEquipmentStatusAfter('');
      setActiveTab('history');
      setFeedback({ text: 'บันทึกประวัติการบำรุงรักษา/สอบเทียบลงฐานข้อมูลเรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        text: 'ไม่สามารถบันทึกข้อมูลได้: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteLog = async (log: MaintenanceLog) => {
    setFeedback(null);
    try {
      await deleteMaintenanceLog(log, currentUser.name);
      setConfirmDeleteId(null);
      setFeedback({ text: 'ลบรายการประวัติเรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        text: 'ไม่สามารถลบรายการได้: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex items-start justify-center">
      <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-4">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-slate-50">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                {equipment.code}
              </span>
              <EquipmentStatusBadge status={equipment.status} />
              <CalibrationBadge status={effectiveCalStatus} />
            </div>
            <h3 className="font-bold text-slate-900 text-base font-['Prompt'] truncate">
              {equipment.name}
            </h3>
            <p className="text-xs text-slate-500">
              หมวด: {equipment.category} · สถานที่: {equipment.location}
              {equipment.serialNumber ? ` · S/N: ${equipment.serialNumber}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Calibration & Maintenance Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-5 py-3.5 bg-white border-b border-slate-100 text-xs">
          <div>
            <span className="text-slate-500 text-[11px] block">สอบเทียบล่าสุด</span>
            <span className="font-semibold text-slate-800 font-mono tabular-nums">
              {equipment.lastCalibrationDate
                ? formatThaiDate(equipment.lastCalibrationDate)
                : '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 text-[11px] block">กำหนดสอบเทียบถัดไป</span>
            <span
              className={`font-semibold font-mono tabular-nums ${
                effectiveCalStatus === 'overdue'
                  ? 'text-rose-700'
                  : effectiveCalStatus === 'due_soon'
                    ? 'text-amber-700'
                    : 'text-slate-800'
              }`}
            >
              {effectiveCalStatus === 'not_required'
                ? 'ไม่ต้องสอบเทียบ'
                : equipment.nextCalibrationDate
                  ? formatThaiDate(equipment.nextCalibrationDate)
                  : '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 text-[11px] block">บำรุงรักษาล่าสุด</span>
            <span className="font-semibold text-slate-800 font-mono tabular-nums">
              {equipment.lastMaintenanceDate
                ? formatThaiDate(equipment.lastMaintenanceDate)
                : '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 text-[11px] block">ค่าบำรุงรักษาสะสม</span>
            <span className="font-semibold text-teal-800 font-mono tabular-nums">
              ฿{totalMaintenanceCost.toLocaleString('th-TH')} ({equipmentLogs.length} ครั้ง)
            </span>
          </div>
        </div>

        {/* Sub-navigation Tabs + Quick Calibration Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50/70 border-b border-slate-200">
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'history'
                  ? 'bg-white text-teal-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>ประวัติทั้งหมด ({equipmentLogs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'add'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>บันทึกงานซ่อม / สอบเทียบ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleNotRequired}
            className="text-[11px] font-medium text-slate-600 hover:text-teal-800 border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 rounded-lg transition"
          >
            {effectiveCalStatus === 'not_required'
              ? 'เปิดติดตามการสอบเทียบ'
              : 'ระบุว่าไม่ต้องสอบเทียบ'}
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-5 mt-4 p-3 rounded-xl text-xs flex items-center gap-2 border ${
              feedback.isError
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {feedback.isError ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Modal Content */}
        <div className="p-5 max-h-[65vh] overflow-y-auto">
          {activeTab === 'history' ? (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'ทั้งหมด'],
                    ['calibration', 'สอบเทียบ (Calibration)'],
                    ['preventive', 'บำรุงรักษาตามรอบ'],
                    ['repair', 'ซ่อมแซม'],
                    ['cleaning', 'ฆ่าเชื้อ/ทำความสะอาด'],
                  ] as Array<['all' | MaintenanceType, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                      typeFilter === key
                        ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {filteredLogs.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                  <Wrench className="w-9 h-9 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    ยังไม่มีประวัติการบำรุงรักษาหรือสอบเทียบสำหรับอุปกรณ์ชิ้นนี้
                  </p>
                  <p className="text-[11px] text-slate-400">
                    บันทึกการตรวจเช็ค ซ่อมแซม หรือผลสอบเทียบเพื่อติดตามมาตรฐานความปลอดภัย
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('add')}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-4 py-2 transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>บันทึกประวัติรายการแรก</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLogs.map((log) => {
                    const meta = MAINTENANCE_TYPE_META[log.maintenanceType];
                    return (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${meta.colorClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="font-mono tabular-nums text-slate-700 font-semibold flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {formatThaiDate(log.performedDate)}
                            </span>
                            {log.calibrationResult &&
                              log.calibrationResult !== 'not_applicable' && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                    log.calibrationResult === 'failed'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  <FileCheck2 className="w-3 h-3" />
                                  {CALIBRATION_RESULT_LABEL[log.calibrationResult]}
                                </span>
                              )}
                          </div>

                          <div className="flex items-center gap-2">
                            {typeof log.cost === 'number' && log.cost > 0 && (
                              <span className="font-mono tabular-nums font-semibold text-slate-700">
                                ฿{log.cost.toLocaleString('th-TH')}
                              </span>
                            )}
                            {confirmDeleteId === log.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteLog(log)}
                                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px]"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(log.id)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="ลบรายการนี้"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-slate-700 leading-relaxed">{log.details}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                          <span>ผู้ดำเนินการ: {log.performedBy}</span>
                          {log.vendorOrUnit && <span>หน่วยงาน: {log.vendorOrUnit}</span>}
                          {log.certificateNo && (
                            <span className="font-mono text-sky-800">
                              Cert: {log.certificateNo}
                            </span>
                          )}
                          {log.nextDueDate && (
                            <span className="font-mono text-teal-800">
                              ครบกำหนดถัดไป: {formatThaiDate(log.nextDueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Add Maintenance / Calibration Log Form */
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    ประเภทการดำเนินการ: <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={maintenanceType}
                    onChange={(e) => setMaintenanceType(e.target.value as MaintenanceType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  >
                    <option value="calibration">สอบเทียบเครื่องมือ (Calibration)</option>
                    <option value="preventive">บำรุงรักษาตามรอบ (Preventive Maintenance)</option>
                    <option value="repair">ซ่อมแซมแก้ไข / เปลี่ยนอะไหล่</option>
                    <option value="cleaning">ทำความสะอาดและฆ่าเชื้อ</option>
                    <option value="inspection">ตรวจเช็คสภาพก่อน/หลังยืม</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    วันที่ดำเนินการ: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={performedDate}
                    onChange={(e) => setPerformedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    ผู้ดำเนินการ / ช่างเทคนิค: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={performedBy}
                    onChange={(e) => setPerformedBy(e.target.value)}
                    placeholder="ชื่อเจ้าหน้าที่ หรือนายช่าง"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    หน่วยงาน / บริษัทผู้สอบเทียบ:
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={vendorOrUnit}
                    onChange={(e) => setVendorOrUnit(e.target.value)}
                    placeholder="เช่น ศูนย์วิศวกรรมการแพทย์ / รพ.ดอนพุด"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Calibration Details Block */}
              {(maintenanceType === 'calibration' || maintenanceType === 'preventive') && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3">
                  <div className="flex items-center gap-1.5 font-bold text-sky-900">
                    <Gauge className="w-4 h-4 text-sky-700" />
                    <span>
                      {maintenanceType === 'calibration'
                        ? 'ข้อมูลผลการสอบเทียบ (Calibration)'
                        : 'กำหนดการบำรุงรักษาครั้งถัดไป'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {maintenanceType === 'calibration' && (
                      <>
                        <div>
                          <label className="font-medium text-slate-700 block mb-1">
                            ผลการสอบเทียบ:
                          </label>
                          <select
                            value={calibrationResult}
                            onChange={(e) =>
                              setCalibrationResult(e.target.value as CalibrationResult)
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                          >
                            <option value="passed">ผ่านเกณฑ์มาตรฐาน</option>
                            <option value="adjusted_passed">ปรับเทียบแล้วผ่านเกณฑ์</option>
                            <option value="failed">ไม่ผ่านเกณฑ์ (งดใช้งาน)</option>
                          </select>
                        </div>

                        <div>
                          <label className="font-medium text-slate-700 block mb-1">
                            เลขที่ใบรับรอง (Cert No.):
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={certificateNo}
                            onChange={(e) => setCertificateNo(e.target.value)}
                            placeholder="เช่น CAL-69-0142"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                          />
                        </div>
                      </>
                    )}

                    <div className={maintenanceType === 'calibration' ? '' : 'sm:col-span-2'}>
                      <label className="font-medium text-slate-700 block mb-1">
                        ครบกำหนดครั้งถัดไป:
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="date"
                          value={nextDueDate}
                          onChange={(e) => setNextDueDate(e.target.value)}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNextDueDate(addMonthsToDateStr(performedDate, 6))
                          }
                          className="px-2 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium whitespace-nowrap"
                        >
                          +6 ด.
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setNextDueDate(addMonthsToDateStr(performedDate, 12))
                          }
                          className="px-2 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium whitespace-nowrap"
                        >
                          +1 ปี
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  รายละเอียดการซ่อมบำรุง / สิ่งที่ตรวจพบ / อะไหล่ที่เปลี่ยน:{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={600}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="เช่น ตรวจวัดความเข้มข้นออกซิเจนได้ 94% เปลี่ยนไส้กรองอากาศและทำความสะอาดระบบ..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    ค่าใช้จ่าย (บาท):
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={costInput}
                    onChange={(e) => setCostInput(e.target.value)}
                    placeholder="0 (หากไม่มีค่าใช้จ่ายให้เว้นว่าง)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums focus:border-teal-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    อัปเดตสถานะอุปกรณ์หลังดำเนินการ:
                  </label>
                  <select
                    value={equipmentStatusAfter}
                    onChange={(e) =>
                      setEquipmentStatusAfter(e.target.value as '' | EquipmentStatus)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  >
                    <option value="">คงสถานะเดิม ({equipment.status})</option>
                    <option value="available">เปลี่ยนเป็น: พร้อมให้ยืม (Available)</option>
                    <option value="maintenance">เปลี่ยนเป็น: ซ่อมบำรุง/งดใช้ชั่วคราว</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50"
                >
                  กลับหน้าประวัติ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
