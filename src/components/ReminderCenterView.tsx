import React, { useMemo, useState } from 'react';
import {
  LoanRecord,
  ReminderLog,
  ReminderChannel,
  AppUser,
} from '../types';
import { deleteReminderLog } from '../services/dbService';
import {
  formatThaiDate,
  formatThaiDateTime,
  formatPhone,
  maskPhone,
  getDaysRemaining,
} from '../utils/pdpa';
import {
  getChannelBadgeClass,
  getChannelLabel,
  getReminderTypeLabel,
} from './ReturnReminderModal';
import {
  Bell,
  AlertTriangle,
  Clock,
  MessageCircle,
  MessageSquare,
  Phone,
  History,
  Search,
  Eye,
  EyeOff,
  Trash2,
  CheckCircle2,
  Calendar,
  Send,
  Database,
} from 'lucide-react';

interface ReminderCenterViewProps {
  loans: LoanRecord[];
  reminderLogs: ReminderLog[];
  currentUser: AppUser;
  onOpenReminder: (loan: LoanRecord) => void;
  onSelectLoan: (loan: LoanRecord) => void;
}

export const ReminderCenterView: React.FC<ReminderCenterViewProps> = ({
  loans,
  reminderLogs,
  currentUser,
  onOpenReminder,
  onSelectLoan,
}) => {
  const [subTab, setSubTab] = useState<'overdue' | 'due_soon' | 'active' | 'history'>('overdue');
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | ReminderChannel>('all');
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReminderLog | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Active delivered loans
  const activeLoans = useMemo(
    () => loans.filter((l) => l.status === 'delivered'),
    [loans]
  );

  // Map loanId -> reminder logs
  const logsByLoan = useMemo(() => {
    const map: Record<string, ReminderLog[]> = {};
    for (const log of reminderLogs) {
      if (!map[log.loanId]) map[log.loanId] = [];
      map[log.loanId].push(log);
    }
    return map;
  }, [reminderLogs]);

  const overdueLoans = useMemo(
    () =>
      activeLoans
        .filter((l) => getDaysRemaining(l.expectedReturnDate).isOverdue)
        .sort(
          (a, b) =>
            getDaysRemaining(b.expectedReturnDate).days -
            getDaysRemaining(a.expectedReturnDate).days
        ),
    [activeLoans]
  );

  const dueSoonLoans = useMemo(
    () =>
      activeLoans
        .filter((l) => {
          const check = getDaysRemaining(l.expectedReturnDate);
          return !check.isOverdue && check.days <= 7;
        })
        .sort(
          (a, b) =>
            getDaysRemaining(a.expectedReturnDate).days -
            getDaysRemaining(b.expectedReturnDate).days
        ),
    [activeLoans]
  );

  const sentTodayCount = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return reminderLogs.filter((l) => (l.sentAt || '').startsWith(todayStr)).length;
  }, [reminderLogs]);

  const displayedLoans = useMemo(() => {
    const source =
      subTab === 'overdue'
        ? overdueLoans
        : subTab === 'due_soon'
        ? dueSoonLoans
        : activeLoans;

    if (!searchQuery.trim()) return source;
    const q = searchQuery.toLowerCase().trim();
    return source.filter(
      (l) =>
        l.patientName.toLowerCase().includes(q) ||
        l.caregiverName.toLowerCase().includes(q) ||
        l.requestNo.toLowerCase().includes(q) ||
        l.equipmentName.toLowerCase().includes(q) ||
        l.equipmentCode.toLowerCase().includes(q) ||
        l.caregiverPhone.includes(q)
    );
  }, [subTab, overdueLoans, dueSoonLoans, activeLoans, searchQuery]);

  const displayedHistory = useMemo(() => {
    return reminderLogs.filter((log) => {
      if (channelFilter !== 'all' && log.channel !== channelFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        log.patientName.toLowerCase().includes(q) ||
        log.caregiverName.toLowerCase().includes(q) ||
        log.requestNo.toLowerCase().includes(q) ||
        log.equipmentCode.toLowerCase().includes(q) ||
        log.equipmentName.toLowerCase().includes(q) ||
        log.sentBy.toLowerCase().includes(q) ||
        log.message.toLowerCase().includes(q)
      );
    });
  }, [reminderLogs, channelFilter, searchQuery]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteReminderLog(deleteTarget, currentUser.name);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#06C755]/10 border border-[#06C755]/25 text-[#05963f] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-xl font-bold text-slate-800 font-['Prompt']">
              ระบบแจ้งเตือนกำหนดคืนอุปกรณ์ (LINE / SMS)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ส่งข้อความเตือนกำหนดคืนให้ผู้ป่วยหรือญาติ และตรวจสอบประวัติการแจ้งเตือนแบบเรียลไทม์จาก Firebase (upakorn-b68e3)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowFullPhone(!showFullPhone)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            {showFullPhone ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-teal-700" />
                <span>ซ่อนเบอร์โทร</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงเบอร์เต็ม</span>
              </>
            )}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-800">
            <Database className="w-3.5 h-3.5" />
            <span>ซิงค์เรียลไทม์</span>
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setSubTab('overdue')}
          className={`text-left rounded-2xl p-4 border shadow-xs transition ${
            subTab === 'overdue'
              ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-100'
              : 'bg-white border-slate-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">เกินกำหนดส่งคืน</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-rose-700 font-['Prompt']">
            {overdueLoans.length}
          </div>
          <p className="text-[11px] text-rose-600 mt-0.5">ควรแจ้งเตือนเร่งด่วน</p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('due_soon')}
          className={`text-left rounded-2xl p-4 border shadow-xs transition ${
            subTab === 'due_soon'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-100'
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">ครบกำหนดใน 7 วัน</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-amber-700 font-['Prompt']">
            {dueSoonLoans.length}
          </div>
          <p className="text-[11px] text-amber-700 mt-0.5">แจ้งเตือนล่วงหน้าได้</p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('active')}
          className={`text-left rounded-2xl p-4 border shadow-xs transition ${
            subTab === 'active'
              ? 'bg-teal-50 border-teal-300 ring-2 ring-teal-100'
              : 'bg-white border-slate-200 hover:border-teal-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">กำลังยืมทั้งหมด</span>
            <Send className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-teal-700 font-['Prompt']">
            {activeLoans.length}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">พร้อมส่งข้อความติดตาม</p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`text-left rounded-2xl p-4 border shadow-xs transition ${
            subTab === 'history'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-100'
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">ประวัติแจ้งเตือนสะสม</span>
            <History className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl sm:text-3xl font-bold text-emerald-700 font-['Prompt']">
            {reminderLogs.length}
          </div>
          <p className="text-[11px] text-emerald-700 mt-0.5">วันนี้ส่งแล้ว {sentTodayCount} ครั้ง</p>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'overdue' as const, label: 'เกินกำหนดส่งคืน', count: overdueLoans.length, alert: overdueLoans.length > 0 },
            { id: 'due_soon' as const, label: 'ใกล้ครบกำหนด (≤ 7 วัน)', count: dueSoonLoans.length },
            { id: 'active' as const, label: 'กำลังยืมทั้งหมด', count: activeLoans.length },
            { id: 'history' as const, label: 'ประวัติการแจ้งเตือน', count: reminderLogs.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium transition ${
                subTab === tab.id
                  ? 'bg-teal-700 text-white shadow-xs font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  subTab === tab.id
                    ? 'bg-teal-900/50 text-white'
                    : tab.alert
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className={`${subTab === 'history' ? 'sm:col-span-8' : 'sm:col-span-12'} relative`}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={
                subTab === 'history'
                  ? 'ค้นหาชื่อผู้ป่วย, ผู้ยืม, เลขคำขอ, รหัสอุปกรณ์, ผู้แจ้งเตือน หรือข้อความ...'
                  : 'ค้นหาชื่อผู้ป่วย, ญาติผู้ดูแล, เลขคำขอ, รหัสอุปกรณ์ หรือเบอร์โทร...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 pl-9 pr-4 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          {subTab === 'history' && (
            <div className="sm:col-span-4">
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as 'all' | ReminderChannel)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white text-slate-700 focus:border-teal-500 focus:outline-hidden"
              >
                <option value="all">ทุกช่องทางการแจ้งเตือน</option>
                <option value="line">LINE</option>
                <option value="sms">ข้อความ SMS</option>
                <option value="copy_message">คัดลอกข้อความ</option>
                <option value="phone">โทรแจ้ง</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      {subTab !== 'history' ? (
        displayedLoans.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-700">
              {subTab === 'overdue'
                ? 'ไม่มีอุปกรณ์ที่เกินกำหนดส่งคืน'
                : subTab === 'due_soon'
                ? 'ไม่มีอุปกรณ์ที่ใกล้ครบกำหนดภายใน 7 วัน'
                : 'ไม่พบรายการที่กำลังยืมอยู่ในขณะนี้'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              ข้อมูลอัปเดตอัตโนมัติแบบเรียลไทม์จาก Firebase Firestore
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">คำขอ / อุปกรณ์</th>
                    <th className="py-3 px-4">ผู้ป่วย / ญาติผู้รับแจ้ง</th>
                    <th className="py-3 px-4">กำหนดส่งคืน</th>
                    <th className="py-3 px-4">การแจ้งเตือนล่าสุด</th>
                    <th className="py-3 px-4 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedLoans.map((loan) => {
                    const check = getDaysRemaining(loan.expectedReturnDate);
                    const loanLogs = logsByLoan[loan.id] || [];
                    const lastLog = loanLogs[0];
                    return (
                      <tr key={loan.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectLoan(loan)}
                            className="font-mono font-bold text-teal-700 hover:underline block"
                          >
                            {loan.requestNo}
                          </button>
                          <div className="font-semibold text-slate-800 mt-0.5">
                            {loan.equipmentName}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {loan.equipmentCode}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">{loan.patientName}</div>
                          <div className="text-[11px] text-slate-500">
                            ญาติ: {loan.caregiverName} ({loan.caregiverRelation})
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {showFullPhone
                                ? formatPhone(loan.caregiverPhone)
                                : maskPhone(loan.caregiverPhone)}
                            </span>
                            {loan.caregiverLineId && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                LINE: {loan.caregiverLineId}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1 text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>{formatThaiDate(loan.expectedReturnDate)}</span>
                          </div>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              check.isOverdue
                                ? 'bg-rose-100 text-rose-800 border-rose-200'
                                : check.days <= 7
                                ? 'bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {check.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          {lastLog ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${getChannelBadgeClass(
                                    lastLog.channel
                                  )}`}
                                >
                                  {getChannelLabel(lastLog.channel)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-700">
                                  รวม {loanLogs.length} ครั้ง
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500">
                                ล่าสุด: {formatThaiDateTime(lastLog.sentAt)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">ยังไม่เคยแจ้งเตือน</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenReminder(loan)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white px-3 py-2 text-xs font-semibold shadow-2xs transition whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>แจ้งเตือน LINE / SMS</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : displayedHistory.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-700">
            ยังไม่มีประวัติการแจ้งเตือนกำหนดคืน
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            เมื่อเจ้าหน้าที่กดแจ้งเตือนผ่าน LINE, SMS, คัดลอกข้อความ หรือบันทึกโทรแจ้ง ประวัติจะแสดงที่นี่ทันที
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">วัน-เวลาแจ้งเตือน</th>
                  <th className="py-3 px-4">คำขอ / อุปกรณ์</th>
                  <th className="py-3 px-4">ผู้รับแจ้ง</th>
                  <th className="py-3 px-4">ช่องทาง / ประเภท</th>
                  <th className="py-3 px-4">ข้อความแจ้งเตือน</th>
                  <th className="py-3 px-4">ผู้ส่ง</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedHistory.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition align-top">
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600 text-[11px]">
                      {formatThaiDateTime(log.sentAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-teal-700">{log.requestNo}</div>
                      <div className="text-[11px] font-medium text-slate-800">{log.equipmentName}</div>
                      <div className="text-[10px] font-mono text-slate-400">{log.equipmentCode}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{log.patientName}</div>
                      <div className="text-[11px] text-slate-500">ผู้รับ: {log.caregiverName}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {showFullPhone ? formatPhone(log.recipientPhone) : maskPhone(log.recipientPhone)}
                      </div>
                      {log.recipientLineId && (
                        <div className="text-[10px] text-emerald-700">LINE: {log.recipientLineId}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap space-y-1">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getChannelBadgeClass(
                            log.channel
                          )}`}
                        >
                          {log.channel === 'line' ? (
                            <MessageCircle className="w-3 h-3" />
                          ) : log.channel === 'sms' ? (
                            <MessageSquare className="w-3 h-3" />
                          ) : log.channel === 'phone' ? (
                            <Phone className="w-3 h-3" />
                          ) : null}
                          {getChannelLabel(log.channel)}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {getReminderTypeLabel(log.reminderType)}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="text-[11px] text-slate-700 whitespace-pre-line line-clamp-3">
                        {log.message}
                      </p>
                      {log.note && (
                        <p className="mt-1 text-[10px] text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-0.5">
                          หมายเหตุ: {log.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[11px] text-slate-600">
                      {log.sentBy}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(log)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="ลบรายการประวัตินี้"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-rose-700 font-['Prompt']">
              ยืนยันการลบประวัติการแจ้งเตือน
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              ต้องการลบประวัติการแจ้งเตือนคำขอ <strong className="font-mono">{deleteTarget.requestNo}</strong> ({deleteTarget.patientName}) เมื่อวันที่ {formatThaiDateTime(deleteTarget.sentAt)} หรือไม่?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50"
              >
                {isDeleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
