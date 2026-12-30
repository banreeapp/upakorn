import React, { useMemo, useState } from 'react';
import {
  LoanRecord,
  ReminderChannel,
  ReminderLog,
  ReminderType,
  AppUser,
  SystemSettings,
} from '../types';
import {
  addReminderLog,
  updateLoanCaregiverLineId,
  DEFAULT_SYSTEM_SETTINGS,
} from '../services/dbService';
import {
  formatThaiDate,
  formatThaiDateTime,
  formatPhone,
  getDaysRemaining,
} from '../utils/pdpa';
import {
  X,
  Bell,
  MessageCircle,
  MessageSquare,
  Copy,
  Check,
  Phone,
  AlertCircle,
  Calendar,
  Clock,
  ExternalLink,
  CheckCircle2,
  User,
  Save,
} from 'lucide-react';

interface ReturnReminderModalProps {
  loan: LoanRecord;
  reminderLogs: ReminderLog[];
  currentUser: AppUser;
  systemSettings?: SystemSettings;
  onClose: () => void;
}

export function buildReminderMessage(
  loan: LoanRecord,
  type: ReminderType,
  settings: SystemSettings
): string {
  const dueText = formatThaiDate(loan.expectedReturnDate);
  const daysInfo = getDaysRemaining(loan.expectedReturnDate);
  const org = settings.organizationName || 'เครือข่ายบริการสุขภาพอำเภอดอนพุด';
  const contact = settings.contactPhone ? ` โทร ${settings.contactPhone}` : '';

  if (type === 'overdue') {
    return [
      `แจ้งเตือนเกินกำหนดส่งคืนอุปกรณ์การแพทย์ (${org})`,
      `เรียนคุณ${loan.caregiverName} (ผู้ดูแลคุณ${loan.patientName})`,
      `อุปกรณ์: ${loan.equipmentName} (รหัส ${loan.equipmentCode})`,
      `เลขที่คำขอ: ${loan.requestNo}`,
      `ครบกำหนดส่งคืนเมื่อวันที่ ${dueText} (${daysInfo.label})`,
      `หากผู้ป่วยพ้นความจำเป็นหรือสะดวกส่งคืน กรุณาติดต่อเจ้าหน้าที่เพื่อประสานการรับคืน หรือแจ้งขอขยายระยะเวลายืม${contact} ขอบคุณครับ/ค่ะ`,
    ].join('\n');
  }

  if (type === 'due_today') {
    return [
      `แจ้งเตือนครบกำหนดส่งคืนอุปกรณ์การแพทย์วันนี้ (${org})`,
      `เรียนคุณ${loan.caregiverName} (ผู้ดูแลคุณ${loan.patientName})`,
      `อุปกรณ์: ${loan.equipmentName} (รหัส ${loan.equipmentCode})`,
      `เลขที่คำขอ: ${loan.requestNo}`,
      `ครบกำหนดส่งคืนวันนี้ (${dueText})`,
      `กรุณาติดต่อเจ้าหน้าที่เพื่อส่งคืนอุปกรณ์หรือแจ้งต่ออายุการใช้งานหากผู้ป่วยยังจำเป็นต้องใช้${contact} ขอบคุณครับ/ค่ะ`,
    ].join('\n');
  }

  if (type === 'upcoming') {
    return [
      `แจ้งเตือนกำหนดส่งคืนอุปกรณ์การแพทย์ล่วงหน้า (${org})`,
      `เรียนคุณ${loan.caregiverName} (ผู้ดูแลคุณ${loan.patientName})`,
      `อุปกรณ์: ${loan.equipmentName} (รหัส ${loan.equipmentCode})`,
      `เลขที่คำขอ: ${loan.requestNo}`,
      `กำหนดส่งคืนวันที่ ${dueText} (${daysInfo.label})`,
      `หากประสงค์ส่งคืนก่อนกำหนด หรือต้องการขยายเวลาการยืม กรุณาแจ้งเจ้าหน้าที่ล่วงหน้า${contact} ขอบคุณครับ/ค่ะ`,
    ].join('\n');
  }

  return [
    `เรียนคุณ${loan.caregiverName} (ผู้ดูแลคุณ${loan.patientName})`,
    `จาก ${org}`,
    `ขออนุญาตติดตามการใช้งานอุปกรณ์ ${loan.equipmentName} (${loan.equipmentCode}) เลขคำขอ ${loan.requestNo}`,
    `กำหนดส่งคืนวันที่ ${dueText}`,
    `ติดต่อเจ้าหน้าที่${contact}`,
  ].join('\n');
}

export function buildLineShareUrl(message: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(message)}`;
}

export function buildSmsUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  return `sms:${cleanPhone}?body=${encodeURIComponent(message)}`;
}

export const ReturnReminderModal: React.FC<ReturnReminderModalProps> = ({
  loan,
  reminderLogs,
  currentUser,
  systemSettings = DEFAULT_SYSTEM_SETTINGS,
  onClose,
}) => {
  const daysCheck = getDaysRemaining(loan.expectedReturnDate);

  const initialType: ReminderType = daysCheck.isOverdue
    ? 'overdue'
    : daysCheck.days === 0
    ? 'due_today'
    : 'upcoming';

  const [reminderType, setReminderType] = useState<ReminderType>(initialType);
  const [message, setMessage] = useState(() =>
    buildReminderMessage(loan, initialType, systemSettings)
  );
  const [lineId, setLineId] = useState(loan.caregiverLineId || '');
  const [note, setNote] = useState('');
  const [savingLineId, setSavingLineId] = useState(false);
  const [lineIdSaved, setLineIdSaved] = useState(false);
  const [isLogging, setIsLogging] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loanHistory = useMemo(
    () => reminderLogs.filter((log) => log.loanId === loan.id),
    [reminderLogs, loan.id]
  );

  const handleSelectType = (nextType: ReminderType) => {
    setReminderType(nextType);
    setMessage(buildReminderMessage(loan, nextType, systemSettings));
  };

  const handleSaveLineId = async () => {
    setSavingLineId(true);
    setLineIdSaved(false);
    setFeedback(null);
    try {
      await updateLoanCaregiverLineId(loan.id, lineId);
      setLineIdSaved(true);
      setTimeout(() => setLineIdSaved(false), 2500);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: 'ไม่สามารถบันทึก LINE ID ได้: ' + (err instanceof Error ? err.message : String(err)),
      });
    } finally {
      setSavingLineId(false);
    }
  };

  const logNotification = async (
    channel: ReminderChannel,
    status: 'sent' | 'logged',
    successMessage: string
  ) => {
    if (!message.trim()) {
      setFeedback({ kind: 'error', text: 'กรุณาระบุข้อความแจ้งเตือนก่อนดำเนินการ' });
      return false;
    }

    setIsLogging(true);
    setFeedback(null);
    try {
      await addReminderLog(
        {
          loan,
          channel,
          reminderType,
          message: message.trim().slice(0, 1000),
          recipientLineId: lineId.trim() || undefined,
          status,
          note: note.trim() || undefined,
        },
        currentUser.name || 'เจ้าหน้าที่ อ.ดอนพุด'
      );
      if (lineId.trim() !== (loan.caregiverLineId || '').trim()) {
        await updateLoanCaregiverLineId(loan.id, lineId);
      }
      setNote('');
      setFeedback({ kind: 'success', text: successMessage });
      return true;
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: 'ไม่สามารถบันทึกประวัติลง Firebase ได้: ' + (err instanceof Error ? err.message : String(err)),
      });
      return false;
    } finally {
      setIsLogging(false);
    }
  };

  const handleCopyAndLog = async () => {
    if (!message.trim()) {
      setFeedback({ kind: 'error', text: 'กรุณาระบุข้อความแจ้งเตือนก่อนคัดลอก' });
      return;
    }
    try {
      await navigator.clipboard.writeText(message.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be restricted in some preview frames; still log message
    }
    await logNotification(
      'copy_message',
      'logged',
      'คัดลอกข้อความและบันทึกประวัติการแจ้งเตือนลง Firebase เรียบร้อยแล้ว'
    );
  };

  const lineShareUrl = buildLineShareUrl(message.trim() || 'แจ้งเตือนกำหนดคืนอุปกรณ์การแพทย์');
  const smsUrl = buildSmsUrl(loan.caregiverPhone || '', message.trim());

  const cleanPhone = (loan.caregiverPhone || '').replace(/[^0-9+]/g, '');

  return (
    <div className="fixed inset-0 z-60 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex justify-center items-start">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden my-4 border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-gradient-to-r from-emerald-50 to-teal-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#06C755] text-white flex items-center justify-center shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 font-['Prompt']">
                แจ้งเตือนกำหนดคืนอุปกรณ์ (LINE / ข้อความ SMS)
              </h2>
              <p className="text-xs text-slate-600">
                คำขอ <span className="font-mono font-semibold">{loan.requestNo}</span> ·{' '}
                {loan.equipmentName} ({loan.equipmentCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/80 hover:text-slate-600 transition"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
          {/* Recipient summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <User className="w-3.5 h-3.5 text-teal-600" />
                <span>ผู้ป่วย: {loan.patientName}</span>
              </div>
              <div className="text-slate-600">
                ผู้รับแจ้ง/ญาติ: <strong>{loan.caregiverName}</strong> ({loan.caregiverRelation})
              </div>
              <div className="text-slate-600 flex items-center gap-1">
                <Phone className="w-3 h-3 text-slate-400" />
                <span className="font-mono font-medium">{formatPhone(loan.caregiverPhone)}</span>
              </div>
            </div>

            <div className="space-y-1.5 sm:text-right">
              <div className="inline-flex items-center gap-1 text-slate-700 font-medium">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>กำหนดส่งคืน: <strong>{formatThaiDate(loan.expectedReturnDate)}</strong></span>
              </div>
              <div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    daysCheck.isOverdue
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : daysCheck.days <= 7
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {daysCheck.label}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                ประวัติแจ้งเตือนแล้ว <strong>{loanHistory.length}</strong> ครั้ง
              </div>
            </div>

            {/* Optional LINE ID input */}
            <div className="sm:col-span-2 pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-[11px] font-medium text-slate-600 shrink-0">
                LINE ID ผู้ป่วย/ญาติ (ถ้ามี):
              </label>
              <div className="flex flex-1 items-center gap-2">
                <input
                  type="text"
                  maxLength={100}
                  value={lineId}
                  onChange={(e) => setLineId(e.target.value)}
                  placeholder="เช่น @somchai หรือ line_id_ญาติ"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#06C755] focus:outline-hidden"
                />
                <button
                  type="button"
                  disabled={savingLineId}
                  onClick={handleSaveLineId}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition disabled:opacity-50"
                >
                  {lineIdSaved ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">บันทึกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3 h-3" />
                      <span>{savingLineId ? 'กำลังบันทึก...' : 'จำ LINE ID'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                feedback.kind === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Template selector */}
          <div className="space-y-2">
            <label className="font-semibold text-slate-700 block">
              เลือกรูปแบบข้อความแจ้งเตือน:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'upcoming', label: 'แจ้งเตือนล่วงหน้า' },
                  { id: 'due_today', label: 'ครบกำหนดวันนี้' },
                  { id: 'overdue', label: 'เกินกำหนดส่งคืน' },
                  { id: 'custom', label: 'ข้อความกำหนดเอง' },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectType(tpl.id)}
                  className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition ${
                    reminderType === tpl.id
                      ? 'bg-teal-600 border-teal-600 text-white shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Message Editor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700">
                ข้อความที่จะส่งให้ผู้ป่วย / ญาติ:
              </label>
              <span className="text-[11px] text-slate-400">
                {message.length}/1000 ตัวอักษร
              </span>
            </div>
            <textarea
              rows={6}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs leading-relaxed focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          {/* Optional note */}
          <div>
            <label className="font-medium text-slate-600 block mb-1">
              หมายเหตุเพิ่มเติมสำหรับเจ้าหน้าที่ (เก็บในประวัติเท่านั้น ไม่ส่งให้ผู้รับ):
            </label>
            <input
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ญาติรับทราบแล้ว จะนำส่งคืนวันศุกร์"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          {/* Send Channels */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="font-semibold text-slate-700">
              เลือกช่องทางส่งแจ้งเตือน (ระบบจะบันทึกประวัติลง Firebase อัตโนมัติ):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* LINE Share */}
              <a
                href={lineShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void logNotification(
                    'line',
                    'sent',
                    'เปิดหน้าส่งข้อความผ่าน LINE และบันทึกประวัติลง Firebase แล้ว'
                  );
                }}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white font-semibold px-4 py-2.5 text-xs shadow-xs transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>ส่งผ่าน LINE &amp; บันทึกประวัติ</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              {/* SMS */}
              {cleanPhone ? (
                <a
                  href={smsUrl}
                  onClick={() => {
                    void logNotification(
                      'sms',
                      'sent',
                      'เปิดแอปข้อความ SMS และบันทึกประวัติลง Firebase แล้ว'
                    );
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold px-4 py-2.5 text-xs shadow-xs transition"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>ส่งข้อความ SMS &amp; บันทึกประวัติ</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex items-center justify-center gap-2 rounded-xl bg-slate-200 text-slate-500 font-semibold px-4 py-2.5 text-xs cursor-not-allowed"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>ไม่มีเบอร์โทรศัพท์สำหรับ SMS</span>
                </button>
              )}

              {/* Copy Message */}
              <button
                type="button"
                disabled={isLogging}
                onClick={handleCopyAndLog}
                className="flex items-center justify-center gap-2 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold px-4 py-2 text-xs transition disabled:opacity-50"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'คัดลอกแล้ว & บันทึกแล้ว' : 'คัดลอกข้อความ (วางใน LINE OA)'}</span>
              </button>

              {/* Log Phone Call */}
              <button
                type="button"
                disabled={isLogging}
                onClick={() =>
                  void logNotification(
                    'phone',
                    'logged',
                    'บันทึกประวัติการโทรแจ้งกำหนดคืนลง Firebase เรียบร้อยแล้ว'
                  )
                }
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-4 py-2 text-xs transition disabled:opacity-50"
              >
                <Phone className="w-4 h-4 text-slate-600" />
                <span>บันทึกว่าโทรแจ้งเรียบร้อย</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              หมายเหตุ: ปุ่มส่งผ่าน LINE จะเปิดแอป/เว็บ LINE เพื่อเลือกผู้ป่วยหรือกลุ่มญาติที่ต้องการส่งข้อความ (หรือกดคัดลอกเพื่อนำไปวางใน LINE OA) และทุกครั้งที่กด ระบบจะบันทึกประวัติการแจ้งเตือนลงใน Firebase ทันที
            </p>
          </div>

          {/* History for this loan */}
          <div className="pt-2 border-t border-slate-200 space-y-2">
            <h3 className="text-xs font-bold text-slate-700">
              ประวัติการแจ้งเตือนของคำขอนี้ ({loanHistory.length} รายการ)
            </h3>
            {loanHistory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-[11px] text-slate-400">
                ยังไม่มีประวัติการแจ้งเตือนสำหรับคำขอนี้
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {loanHistory.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getChannelBadgeClass(
                          log.channel
                        )}`}
                      >
                        {getChannelLabel(log.channel)}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatThaiDateTime(log.sentAt)} · โดย {log.sentBy}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 whitespace-pre-line line-clamp-3">
                      {log.message}
                    </p>
                    {log.note && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-100">
                        หมายเหตุ: {log.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};

export function getChannelLabel(channel: ReminderChannel): string {
  switch (channel) {
    case 'line':
      return 'LINE';
    case 'sms':
      return 'ข้อความ SMS';
    case 'copy_message':
      return 'คัดลอกข้อความ';
    case 'phone':
      return 'โทรแจ้ง';
    default:
      return channel;
  }
}

export function getChannelBadgeClass(channel: ReminderChannel): string {
  switch (channel) {
    case 'line':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'sms':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'copy_message':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'phone':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function getReminderTypeLabel(type: ReminderType): string {
  switch (type) {
    case 'overdue':
      return 'เกินกำหนดคืน';
    case 'due_today':
      return 'ครบกำหนดวันนี้';
    case 'upcoming':
      return 'แจ้งเตือนล่วงหน้า';
    case 'custom':
      return 'กำหนดเอง';
    default:
      return type;
  }
}
