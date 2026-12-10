import React, { useRef, useState } from 'react';
import {
  AdminRecord,
  AppUser,
  AuditLog,
  LoanRecord,
  MedicalEquipment,
  SystemSettings,
} from '../types';
import {
  downloadSystemBackupJson,
  parseAndValidateBackupJson,
  restoreFromBackupJson,
  SystemBackupPayload,
} from '../services/backupService';
import { formatThaiDateTime } from '../utils/pdpa';
import {
  DatabaseBackup,
  Download,
  Upload,
  FileJson,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Building2,
  RefreshCw,
  X,
} from 'lucide-react';

interface SystemBackupPanelProps {
  systemSettings: SystemSettings;
  equipment: MedicalEquipment[];
  loans: LoanRecord[];
  auditLogs: AuditLog[];
  admins: AdminRecord[];
  currentUser: AppUser;
  isAdminOrSuper: boolean;
}

export const SystemBackupPanel: React.FC<SystemBackupPanelProps> = ({
  systemSettings,
  equipment,
  loans,
  auditLogs,
  admins,
  currentUser,
  isAdminOrSuper,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isExporting, setIsExporting] = useState<'full' | 'template' | null>(null);
  const [parsedPreview, setParsedPreview] = useState<SystemBackupPayload | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [includeSettings, setIncludeSettings] = useState(true);
  const [includeEquipment, setIncludeEquipment] = useState(true);
  const [includeLoans, setIncludeLoans] = useState(true);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const handleExport = async (scope: 'full' | 'template') => {
    setIsExporting(scope);
    setFeedback(null);
    try {
      const payload = await downloadSystemBackupJson({
        scope,
        systemSettings,
        equipment,
        loans,
        auditLogs,
        admins,
        actorName: currentUser.name,
      });
      setFeedback({
        text:
          scope === 'full'
            ? `ดาวน์โหลดไฟล์สำรองข้อมูลสมบูรณ์ (.json) เรียบร้อยแล้ว — อุปกรณ์ ${payload.summary.equipmentCount} ชิ้น, รายการยืม ${payload.summary.loansCount} รายการ`
            : `ดาวน์โหลดไฟล์แม่แบบสำหรับ รพ.สต. อื่น (.json) เรียบร้อยแล้ว — ครุภัณฑ์ ${payload.summary.equipmentCount} ชิ้น (ไม่รวมข้อมูลส่วนบุคคลผู้ป่วย)`,
      });
    } catch (err) {
      setFeedback({
        text: 'ไม่สามารถส่งออกไฟล์สำรองได้: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFeedback(null);
    setConfirmOverwrite(false);
    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      setParsedPreview(validated);
      setSelectedFileName(file.name);
      setIncludeEquipment(validated.summary.equipmentCount > 0);
      setIncludeLoans(validated.summary.loansCount > 0);
      setIncludeSettings(true);
    } catch (err) {
      setParsedPreview(null);
      setSelectedFileName('');
      setFeedback({
        text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ JSON ได้',
        isError: true,
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRestore = async () => {
    if (!parsedPreview || !isAdminOrSuper) return;
    if (restoreMode === 'replace' && !confirmOverwrite) {
      setFeedback({
        text: 'กรุณาติ๊กยืนยันก่อนดำเนินการกู้คืนแบบแทนที่ข้อมูลเดิมทั้งหมด',
        isError: true,
      });
      return;
    }

    setIsRestoring(true);
    setFeedback(null);
    try {
      const result = await restoreFromBackupJson(
        parsedPreview,
        {
          mode: restoreMode,
          includeSettings,
          includeEquipment,
          includeLoans,
        },
        currentUser.name
      );
      setParsedPreview(null);
      setSelectedFileName('');
      setConfirmOverwrite(false);
      setFeedback({
        text: `กู้คืนข้อมูลสำเร็จ: นำเข้าอุปกรณ์ ${result.equipmentCount} ชิ้น และรายการยืม-คืน ${result.loansCount} รายการลงฐานข้อมูล Firebase เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setFeedback({
        text: 'เกิดข้อผิดพลาดระหว่างกู้คืนข้อมูล: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <DatabaseBackup className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-sm sm:text-base font-['Prompt']">
              ระบบสำรองและกู้คืนข้อมูลรูปแบบ .json
            </h3>
            <p className="text-xs text-slate-500">
              ดาวน์โหลดฐานข้อมูลทั้งหมดเก็บไว้ในเครื่อง หรือส่งออกแม่แบบสำหรับนำไปติดตั้งใน รพ.สต. แห่งอื่น
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-slate-100 text-slate-700 px-3 py-1 rounded-full self-start sm:self-auto">
          <FileJson className="w-3.5 h-3.5 text-teal-700" />
          Schema v1.0 (.json)
        </span>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Export Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-1.5 font-['Prompt']">
              <Download className="w-4 h-4 text-teal-700" />
              ๑. สำรองข้อมูลออกเป็นไฟล์ .json
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              แนะนำให้สำรองข้อมูลอย่างน้อยสัปดาห์ละ ๑ ครั้ง ป้องกันข้อมูลสูญหายและรองรับการย้ายข้อมูลข้ามหน่วยงาน
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs bg-white p-3 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-400 text-[11px] block">อุปกรณ์ในคลัง</span>
                <strong className="font-mono tabular-nums text-slate-800 text-sm">
                  {equipment.length} ชิ้น
                </strong>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block">ประวัติยืม-คืน</span>
                <strong className="font-mono tabular-nums text-slate-800 text-sm">
                  {loans.length} รายการ
                </strong>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block">บันทึก PDPA</span>
                <strong className="font-mono tabular-nums text-slate-800 text-sm">
                  {auditLogs.length} รายการ
                </strong>
              </div>
              <div>
                <span className="text-slate-400 text-[11px] block">หน่วยบริการ</span>
                <strong className="font-mono tabular-nums text-slate-800 text-sm">
                  {systemSettings.locations.length} แห่ง
                </strong>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('full')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold py-2.5 px-4 text-xs shadow-xs transition"
            >
              <Download className="w-4 h-4" />
              <span>
                {isExporting === 'full'
                  ? 'กำลังสร้างไฟล์สำรอง...'
                  : 'สำรองข้อมูลฉบับสมบูรณ์ (.json)'}
              </span>
            </button>

            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('template')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white hover:bg-teal-50 disabled:opacity-50 text-teal-800 font-semibold py-2.5 px-4 text-xs transition"
            >
              <Building2 className="w-4 h-4 text-teal-700" />
              <span>
                {isExporting === 'template'
                  ? 'กำลังสร้างไฟล์แม่แบบ...'
                  : 'ส่งออกเฉพาะแม่แบบอุปกรณ์สำหรับ รพ.สต. อื่น (.json)'}
              </span>
            </button>

            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>ปุ่มแม่แบบจะไม่ส่งออกข้อมูลผู้ป่วยและเบอร์โทร (ปลอดภัยตาม PDPA)</span>
            </p>
          </div>
        </div>

        {/* Import / Restore Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h4 className="font-bold text-slate-800 text-xs sm:text-sm flex items-center gap-1.5 font-['Prompt']">
              <Upload className="w-4 h-4 text-amber-600" />
              ๒. นำเข้า / กู้คืนข้อมูลจากไฟล์ .json
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              เลือกไฟล์ <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">.json</code> ที่สำรองไว้เพื่อตรวจสอบตัวอย่างข้อมูลก่อนบันทึกลง Firebase
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleSelectFile}
              className="hidden"
            />

            {!parsedPreview ? (
              <button
                type="button"
                disabled={!isAdminOrSuper}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-300 hover:border-teal-400 bg-white rounded-xl p-6 text-center transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FileJson className="w-8 h-8 text-teal-600 mx-auto mb-2" />
                <div className="text-xs font-semibold text-slate-800">
                  คลิกเพื่อเลือกไฟล์สำรองข้อมูล (.json)
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {isAdminOrSuper
                    ? 'รองรับไฟล์ฉบับสมบูรณ์และไฟล์แม่แบบคลังอุปกรณ์'
                    : 'เฉพาะผู้ดูแลระบบ (Admin / Super Admin) เท่านั้น'}
                </div>
              </button>
            ) : (
              <div className="bg-white rounded-xl border border-teal-200 p-3.5 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{selectedFileName}</div>
                    <div className="text-[11px] text-slate-500">
                      จาก: {parsedPreview.appName} · {formatThaiDateTime(parsedPreview.exportedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setParsedPreview(null);
                      setSelectedFileName('');
                      setConfirmOverwrite(false);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                    title="ยกเลิกไฟล์นี้"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2 rounded-lg font-mono tabular-nums text-[11px]">
                  <div>
                    <span className="text-slate-400 block font-sans">อุปกรณ์</span>
                    <strong className="text-teal-800">{parsedPreview.summary.equipmentCount} ชิ้น</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-sans">รายการยืม</span>
                    <strong className="text-slate-800">{parsedPreview.summary.loansCount} รายการ</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-sans">ประเภทไฟล์</span>
                    <strong className="text-slate-700 font-sans">
                      {parsedPreview.exportScope === 'template' ? 'แม่แบบ' : 'ฉบับเต็ม'}
                    </strong>
                  </div>
                </div>

                {/* Data sections to import */}
                <div className="space-y-1.5 text-[11px]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSettings}
                      onChange={(e) => setIncludeSettings(e.target.checked)}
                      className="rounded text-teal-600"
                    />
                    <span>นำเข้าข้อมูลตั้งค่าระบบและรายชื่อสถานที่ ({parsedPreview.data.systemSettings.locations.length} แห่ง)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeEquipment}
                      onChange={(e) => setIncludeEquipment(e.target.checked)}
                      className="rounded text-teal-600"
                    />
                    <span>นำเข้าทะเบียนครุภัณฑ์ ({parsedPreview.summary.equipmentCount} ชิ้น)</span>
                  </label>
                  {parsedPreview.summary.loansCount > 0 && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeLoans}
                        onChange={(e) => setIncludeLoans(e.target.checked)}
                        className="rounded text-teal-600"
                      />
                      <span>นำเข้าประวัติคำขอและรายการยืม-คืน ({parsedPreview.summary.loansCount} รายการ)</span>
                    </label>
                  )}
                </div>

                {/* Merge vs Replace */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('merge');
                      setConfirmOverwrite(false);
                    }}
                    className={`p-2 rounded-lg border text-[11px] font-semibold transition ${
                      restoreMode === 'merge'
                        ? 'bg-teal-50 border-teal-500 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    ผสานข้อมูล (Merge)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestoreMode('replace')}
                    className={`p-2 rounded-lg border text-[11px] font-semibold transition ${
                      restoreMode === 'replace'
                        ? 'bg-rose-50 border-rose-500 text-rose-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    แทนที่ข้อมูลเดิมทั้งหมด
                  </button>
                </div>

                {restoreMode === 'replace' && (
                  <label className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverwrite}
                      onChange={(e) => setConfirmOverwrite(e.target.checked)}
                      className="mt-0.5 rounded text-rose-600"
                    />
                    <span>
                      <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                      ยืนยันว่าต้องการลบข้อมูลอุปกรณ์/รายการยืมชุดปัจจุบัน และแทนที่ด้วยข้อมูลจากไฟล์นี้
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>

          {parsedPreview && (
            <button
              type="button"
              disabled={isRestoring || (!includeSettings && !includeEquipment && !includeLoans)}
              onClick={handleRestore}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-bold py-2.5 px-4 text-xs shadow-xs transition"
            >
              <RefreshCw className={`w-4 h-4 ${isRestoring ? 'animate-spin' : ''}`} />
              <span>{isRestoring ? 'กำลังกู้คืนข้อมูลลง Firebase...' : 'ยืนยันนำเข้าข้อมูลจากไฟล์ JSON'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
