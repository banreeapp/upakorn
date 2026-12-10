import React, { useEffect, useState } from 'react';
import {
  AdminRecord,
  AppUser,
  AuditLog,
  MedicalEquipment,
  LoanRecord,
  SystemSettings,
} from '../types';
import {
  SUPER_ADMIN_UID,
  DEFAULT_SYSTEM_SETTINGS,
  addAdminUser,
  updateAdminUser,
  removeAdminUser,
  updateSystemSettings,
} from '../services/dbService';
import {
  ShieldCheck,
  Crown,
  UserCheck,
  UserPlus,
  Trash2,
  Key,
  Server,
  Lock,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Settings,
  Save,
  RotateCcw,
  Plus,
  MapPin,
  Edit2,
  X,
  BookOpen,
} from 'lucide-react';
import { formatThaiDateTime } from '../utils/pdpa';
import { SystemBackupPanel } from './SystemBackupPanel';

interface AdminManagementProps {
  admins: AdminRecord[];
  currentUser: AppUser;
  onSetCurrentUser: (user: AppUser) => void;
  equipment: MedicalEquipment[];
  loans: LoanRecord[];
  auditLogs?: AuditLog[];
  systemSettings: SystemSettings;
  onOpenDeploymentGuide?: () => void;
}

export const AdminManagement: React.FC<AdminManagementProps> = ({
  admins,
  currentUser,
  onSetCurrentUser,
  equipment,
  loans,
  auditLogs = [],
  systemSettings,
  onOpenDeploymentGuide,
}) => {
  const [newUid, setNewUid] = useState('');
  const [newName, setNewName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Admin inline edit & delete confirm state
  const [editingAdminUid, setEditingAdminUid] = useState<string | null>(null);
  const [editingAdminName, setEditingAdminName] = useState('');
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  // System settings form state
  const [formAppName, setFormAppName] = useState(systemSettings.appName);
  const [formAppSubtitle, setFormAppSubtitle] = useState(systemSettings.appSubtitle);
  const [formOrgName, setFormOrgName] = useState(systemSettings.organizationName);
  const [formNetworkLabel, setFormNetworkLabel] = useState(systemSettings.serviceNetworkLabel);
  const [formWelcomeDesc, setFormWelcomeDesc] = useState(systemSettings.welcomeDescription);
  const [formContactPhone, setFormContactPhone] = useState(systemSettings.contactPhone);
  const [formDefaultLoanDays, setFormDefaultLoanDays] = useState<number>(
    systemSettings.defaultLoanDays
  );
  const [formLocations, setFormLocations] = useState<string[]>(systemSettings.locations);
  const [newLocationInput, setNewLocationInput] = useState('');
  const [editingLocIndex, setEditingLocIndex] = useState<number | null>(null);
  const [editingLocValue, setEditingLocValue] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  // Sync form when remote Firestore systemSettings updates
  useEffect(() => {
    setFormAppName(systemSettings.appName);
    setFormAppSubtitle(systemSettings.appSubtitle);
    setFormOrgName(systemSettings.organizationName);
    setFormNetworkLabel(systemSettings.serviceNetworkLabel);
    setFormWelcomeDesc(systemSettings.welcomeDescription);
    setFormContactPhone(systemSettings.contactPhone);
    setFormDefaultLoanDays(systemSettings.defaultLoanDays);
    setFormLocations(systemSettings.locations);
  }, [systemSettings]);

  const isSuperAdmin = currentUser.uid === SUPER_ADMIN_UID || currentUser.role === 'super_admin';
  const isAdminOrSuper = isSuperAdmin || currentUser.role === 'admin';

  const handleCopySuperAdminUid = () => {
    navigator.clipboard.writeText(SUPER_ADMIN_UID);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleSwitchToSuperAdmin = () => {
    onSetCurrentUser({
      uid: SUPER_ADMIN_UID,
      role: 'super_admin',
      name: 'ผู้ดูแลระบบ อ.ดอนพุด (Super Admin)',
      department: 'ศูนย์ประสานงานเทคโนโลยีสารสนเทศ อ.ดอนพุด',
      isSuperAdmin: true,
    });
    setMessage({ text: 'สลับเข้าสู่โหมดผู้ดูแลระบบสูงสุด (UID: ' + SUPER_ADMIN_UID + ') เรียบร้อยแล้ว' });
  };

  const handleSaveSystemSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminOrSuper) return;

    if (!formAppName.trim() || !formOrgName.trim()) {
      setSettingsFeedback({
        text: 'กรุณาระบุชื่อระบบและชื่อหน่วยงานให้ครบถ้วน',
        isError: true,
      });
      return;
    }

    if (formLocations.length === 0) {
      setSettingsFeedback({
        text: 'ต้องมีสถานที่จัดเก็บอุปกรณ์อย่างน้อย 1 แห่ง',
        isError: true,
      });
      return;
    }

    setIsSavingSettings(true);
    setSettingsFeedback(null);
    try {
      await updateSystemSettings(
        {
          appName: formAppName,
          appSubtitle: formAppSubtitle,
          organizationName: formOrgName,
          serviceNetworkLabel: formNetworkLabel,
          welcomeDescription: formWelcomeDesc,
          contactPhone: formContactPhone,
          defaultLoanDays: formDefaultLoanDays,
          locations: formLocations,
        },
        currentUser.name
      );
      setSettingsFeedback({
        text: 'บันทึกการแก้ไขข้อมูลระบบลงฐานข้อมูล Firebase เรียบร้อยแล้ว',
      });
    } catch (err) {
      setSettingsFeedback({
        text: 'ไม่สามารถบันทึกข้อมูลระบบได้: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleResetDefaultSettings = () => {
    setFormAppName(DEFAULT_SYSTEM_SETTINGS.appName);
    setFormAppSubtitle(DEFAULT_SYSTEM_SETTINGS.appSubtitle);
    setFormOrgName(DEFAULT_SYSTEM_SETTINGS.organizationName);
    setFormNetworkLabel(DEFAULT_SYSTEM_SETTINGS.serviceNetworkLabel);
    setFormWelcomeDesc(DEFAULT_SYSTEM_SETTINGS.welcomeDescription);
    setFormContactPhone(DEFAULT_SYSTEM_SETTINGS.contactPhone);
    setFormDefaultLoanDays(DEFAULT_SYSTEM_SETTINGS.defaultLoanDays);
    setFormLocations(DEFAULT_SYSTEM_SETTINGS.locations);
    setSettingsFeedback({
      text: 'โหลดค่าเริ่มต้นลงในแบบฟอร์มแล้ว กด "บันทึกการตั้งค่าระบบ" เพื่อยืนยัน',
    });
  };

  const handleAddLocation = () => {
    const trimmed = newLocationInput.trim();
    if (!trimmed) return;
    if (formLocations.includes(trimmed)) {
      setSettingsFeedback({ text: `มีสถานที่ "${trimmed}" อยู่ในรายการแล้ว`, isError: true });
      return;
    }
    if (formLocations.length >= 30) {
      setSettingsFeedback({ text: 'เพิ่มสถานที่จัดเก็บได้สูงสุด 30 แห่ง', isError: true });
      return;
    }
    setFormLocations((prev) => [...prev, trimmed]);
    setNewLocationInput('');
    setSettingsFeedback(null);
  };

  const handleSaveLocationEdit = (index: number) => {
    const trimmed = editingLocValue.trim();
    if (!trimmed) return;
    setFormLocations((prev) => prev.map((loc, idx) => (idx === index ? trimmed : loc)));
    setEditingLocIndex(null);
    setEditingLocValue('');
  };

  const handleRemoveLocation = (index: number) => {
    if (formLocations.length <= 1) {
      setSettingsFeedback({
        text: 'ต้องมีสถานที่จัดเก็บอย่างน้อย 1 แห่งในระบบ',
        isError: true,
      });
      return;
    }
    setFormLocations((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUid.trim()) {
      setMessage({ text: 'กรุณากรอก UID ของผู้ใช้งาน', isError: true });
      return;
    }
    setIsLoading(true);
    setMessage(null);
    try {
      await addAdminUser(
        newUid.trim(),
        newName.trim() || 'เจ้าหน้าที่ผู้ดูแลระบบ',
        currentUser.name
      );
      setNewUid('');
      setNewName('');
      setMessage({ text: `เพิ่มผู้ดูแลระบบ UID: ${newUid.trim()} สำเร็จ` });
    } catch (err) {
      setMessage({
        text: 'เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateAdminName = async (uid: string) => {
    if (!editingAdminName.trim()) return;
    setMessage(null);
    try {
      await updateAdminUser(uid, { name: editingAdminName }, currentUser.name);
      setEditingAdminUid(null);
      setEditingAdminName('');
      setMessage({ text: `แก้ไขชื่อผู้ดูแลระบบ UID: ${uid} สำเร็จ` });
    } catch (err) {
      setMessage({
        text: 'เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    if (uid === SUPER_ADMIN_UID) {
      setMessage({ text: 'ไม่สามารถลบ Super Admin สูงสุดของระบบได้', isError: true });
      return;
    }
    try {
      await removeAdminUser(uid, currentUser.name);
      setConfirmRemoveUid(null);
      setMessage({ text: `ยกเลิกสิทธิ์ UID: ${uid} เรียบร้อยแล้ว` });
    } catch (err) {
      setMessage({
        text: 'เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)),
        isError: true,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Super Admin Highlight Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 p-6 sm:p-7 text-white shadow-xl border border-teal-500/30">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-300 border border-amber-400/30">
              <Crown className="w-3.5 h-3.5" />
              <span>ผู้ดูแลระบบสูงสุด (Super Administrator)</span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold font-['Prompt'] text-white">
              สิทธิ์ผู้ดูแลระบบและการตั้งค่า: อ.ดอนพุด
            </h2>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-300 font-medium">UID ผู้ดูแลระบบหลัก:</span>
              <div className="inline-flex items-center gap-2 bg-slate-800/80 px-3 py-1 rounded-lg border border-teal-400/30 text-teal-300 font-mono text-xs sm:text-sm font-bold">
                <Key className="w-3.5 h-3.5 text-amber-300" />
                <span>{SUPER_ADMIN_UID}</span>
                <button
                  type="button"
                  onClick={handleCopySuperAdminUid}
                  className="p-1 hover:text-white transition ml-1"
                  title="คัดลอก UID"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed pt-1">
              ได้รับการกำหนดสิทธิ์ใน Firebase Security Rules สำหรับโปรเจกต์{' '}
              <strong className="text-teal-300 font-mono">upakorn-b68e3</strong>{' '}
              สามารถแก้ไขข้อมูลระบบ หน่วยบริการ ข้อมูลคำขอยืม-คืน อุปกรณ์ และกำหนดสิทธิ์ผู้ดูแลทั้งหมดได้
            </p>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {isSuperAdmin ? (
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-4 py-2.5 rounded-xl text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>คุณกำลังใช้งานในฐานะ Super Admin</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSwitchToSuperAdmin}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2.5 text-xs shadow-lg transition transform active:scale-95"
              >
                <Crown className="w-4 h-4 text-slate-950" />
                <span>สลับเป็น Super Admin (UID: {SUPER_ADMIN_UID})</span>
              </button>
            )}

            {onOpenDeploymentGuide && (
              <button
                type="button"
                onClick={onOpenDeploymentGuide}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold px-4 py-2 text-xs transition"
              >
                <BookOpen className="w-4 h-4 text-teal-300" />
                <span>คู่มือติดตั้งสำหรับ รพ.สต. อื่น</span>
              </button>
            )}
          </div>
        </div>

        {/* Decorative blur */}
        <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-teal-500/10 pointer-events-none blur-3xl" />
      </div>

      {/* System Configuration & Data Editor (Admin Only) */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base font-['Prompt']">
                แก้ไขข้อมูลระบบและหน่วยงาน (System Configuration)
              </h3>
              <p className="text-xs text-slate-500">
                ปรับปรุงชื่อระบบ หน่วยงาน ข้อมูลติดต่อ ระยะเวลายืมเริ่มต้น และรายชื่อคลัง/รพ.สต. ที่ใช้งานทั่วทั้งระบบ
              </p>
            </div>
          </div>

          {systemSettings.updatedAt && (
            <div className="text-[11px] text-slate-400 shrink-0">
              อัปเดตล่าสุด: {formatThaiDateTime(systemSettings.updatedAt)}
            </div>
          )}
        </div>

        {!isAdminOrSuper && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                คุณกำลังดูข้อมูลในบทบาท <strong>{currentUser.name}</strong> — เฉพาะผู้ดูแลระบบ (Admin / Super Admin) จึงจะแก้ไขข้อมูลระบบได้
              </span>
            </div>
            <button
              type="button"
              onClick={handleSwitchToSuperAdmin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold px-3 py-1.5 text-xs shrink-0 self-start sm:self-auto"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>สลับเป็นผู้ดูแลระบบ</span>
            </button>
          </div>
        )}

        {settingsFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
              settingsFeedback.isError
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {settingsFeedback.isError ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{settingsFeedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveSystemSettings} className="space-y-5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                ชื่อระบบ: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={150}
                disabled={!isAdminOrSuper}
                value={formAppName}
                onChange={(e) => setFormAppName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                คำอธิบายระบบ (หัวเว็บ):
              </label>
              <input
                type="text"
                maxLength={250}
                disabled={!isAdminOrSuper}
                value={formAppSubtitle}
                onChange={(e) => setFormAppSubtitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                ชื่อหน่วยงาน / เครือข่ายหลัก: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={200}
                disabled={!isAdminOrSuper}
                value={formOrgName}
                onChange={(e) => setFormOrgName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  เบอร์โทรศัพท์ติดต่อ:
                </label>
                <input
                  type="text"
                  maxLength={60}
                  disabled={!isAdminOrSuper}
                  value={formContactPhone}
                  onChange={(e) => setFormContactPhone(e.target.value)}
                  placeholder="เช่น 036-395-xxx"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  เวลายืมเริ่มต้น (วัน):
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  required
                  disabled={!isAdminOrSuper}
                  value={formDefaultLoanDays}
                  onChange={(e) => setFormDefaultLoanDays(Number(e.target.value) || 90)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">
                ข้อความรายชื่อหน่วยบริการ (แถบด้านบน/เอกสาร):
              </label>
              <input
                type="text"
                maxLength={300}
                disabled={!isAdminOrSuper}
                value={formNetworkLabel}
                onChange={(e) => setFormNetworkLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">
                ข้อความต้อนรับหน้าภาพรวม (Dashboard):
              </label>
              <textarea
                rows={2}
                maxLength={600}
                disabled={!isAdminOrSuper}
                value={formWelcomeDesc}
                onChange={(e) => setFormWelcomeDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>

          {/* Storage Locations / Health Centers Editor */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-teal-600" />
                  รายชื่อสถานที่จัดเก็บอุปกรณ์ / หน่วยบริการ ({formLocations.length} แห่ง)
                </h4>
                <p className="text-[11px] text-slate-500">
                  รายชื่อนี้จะแสดงเป็นตัวเลือกในหน้าคลังอุปกรณ์ การเพิ่ม/แก้ไขครุภัณฑ์ และการพิมพ์ชุด QR Code
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {formLocations.map((loc, idx) => (
                <div
                  key={`${loc}-${idx}`}
                  className="bg-white rounded-xl border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                >
                  {editingLocIndex === idx ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        value={editingLocValue}
                        onChange={(e) => setEditingLocValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveLocationEdit(idx);
                          }
                        }}
                        className="flex-1 min-w-0 rounded-lg border border-teal-400 px-2 py-1 text-xs focus:outline-hidden"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveLocationEdit(idx)}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded"
                        title="ยืนยัน"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLocIndex(null)}
                        className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        title="ยกเลิก"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-medium text-slate-700 truncate">{loc}</span>
                      {isAdminOrSuper && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLocIndex(idx);
                              setEditingLocValue(loc);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition"
                            title="แก้ไขชื่อสถานที่"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveLocation(idx)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="ลบสถานที่"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>

            {isAdminOrSuper && (
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  placeholder="เพิ่มสถานที่จัดเก็บใหม่ เช่น รพ.สต.บ้านหนองบัว..."
                  value={newLocationInput}
                  onChange={(e) => setNewLocationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLocation();
                    }
                  }}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleAddLocation}
                  className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>เพิ่มสถานที่</span>
                </button>
              </div>
            )}
          </div>

          {isAdminOrSuper && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleResetDefaultSettings}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 text-xs font-medium transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>โหลดค่าเริ่มต้นระบบ</span>
              </button>

              <button
                type="submit"
                disabled={isSavingSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold px-5 py-2.5 text-xs shadow-xs disabled:opacity-50 transition"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingSettings ? 'กำลังบันทึกข้อมูลระบบ...' : 'บันทึกการตั้งค่าระบบ'}</span>
              </button>
            </div>
          )}
        </form>
      </div>

      {/* JSON Backup & Restore Panel */}
      <SystemBackupPanel
        systemSettings={systemSettings}
        equipment={equipment}
        loans={loans}
        auditLogs={auditLogs}
        admins={admins}
        currentUser={currentUser}
        isAdminOrSuper={isAdminOrSuper}
      />

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
            message.isError
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          {message.isError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Grid: Admins List & Add Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Administrator List */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-600" />
              <h3 className="font-bold text-slate-800 text-sm font-['Prompt']">
                รายชื่อผู้ดูแลระบบในฐานข้อมูล (Admins)
              </h3>
            </div>
            <span className="text-xs bg-teal-50 text-teal-700 px-2.5 py-0.5 rounded-full font-semibold border border-teal-200 font-mono tabular-nums">
              {admins.length} คน
            </span>
          </div>

          <div className="space-y-3">
            {/* Super Admin Card */}
            <div className="p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/40 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-xs sm:text-sm">
                      ผู้ดูแลระบบสูงสุด (Super Administrator)
                    </span>
                    <span className="bg-amber-400 text-slate-900 text-[10px] font-bold px-1.5 py-0.2 rounded">
                      หลัก
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-700 bg-white px-2 py-0.5 rounded border border-amber-200 inline-block">
                    UID: <strong>{SUPER_ADMIN_UID}</strong>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    สิทธิ์ระดับ Root ใน Firestore Security Rules
                  </p>
                </div>
              </div>
              <span className="text-[10px] text-amber-800 font-semibold bg-amber-100 px-2 py-1 rounded-md shrink-0">
                ถาวร (Locked)
              </span>
            </div>

            {/* Other Admins from database */}
            {admins
              .filter((a) => a.uid !== SUPER_ADMIN_UID)
              .map((admin) => (
                <div
                  key={admin.uid}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 flex items-center justify-between gap-3 transition"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 font-bold text-xs">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {editingAdminUid === admin.uid ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingAdminName}
                            onChange={(e) => setEditingAdminName(e.target.value)}
                            className="flex-1 rounded-lg border border-teal-400 bg-white px-2.5 py-1 text-xs focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAdminName(admin.uid)}
                            className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-semibold"
                          >
                            บันทึก
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingAdminUid(null)}
                            className="px-2 py-1 rounded-lg border border-slate-300 text-slate-600 text-[11px]"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="font-semibold text-slate-800 text-xs truncate">
                            {admin.name || 'เจ้าหน้าที่ผู้ดูแลระบบ'}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 truncate">
                            UID: {admin.uid}
                          </div>
                          {admin.assignedAt && (
                            <div className="text-[10px] text-slate-400">
                              แต่งตั้งเมื่อ: {formatThaiDateTime(admin.assignedAt)}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {isSuperAdmin && editingAdminUid !== admin.uid && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAdminUid(admin.uid);
                          setEditingAdminName(admin.name || '');
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition"
                        title="แก้ไขชื่อผู้ดูแลระบบ"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      {confirmRemoveUid === admin.uid ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(admin.uid)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                          >
                            ยืนยันลบ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(null)}
                            className="px-2 py-1 rounded-lg border border-slate-300 text-slate-600 text-[11px]"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(admin.uid)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="ยกเลิกสิทธิ์ผู้ดูแลระบบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>

        {/* Add Admin Form & System Status */}
        <div className="lg:col-span-5 space-y-4">
          {/* Add Admin Box */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-teal-600" />
              <h3 className="font-bold text-slate-800 text-sm font-['Prompt']">
                แต่งตั้งผู้ดูแลระบบเพิ่ม
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              กำหนดสิทธิ์ให้เจ้าหน้าที่ รพ.ดอนพุด หรือ สสอ.ดอนพุด โดยระบุ Firebase UID
            </p>

            <form onSubmit={handleAddAdmin} className="space-y-3 text-xs pt-1">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Firebase UID ผู้ใช้งาน: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น b8XvK92l..."
                  value={newUid}
                  onChange={(e) => setNewUid(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  ชื่อ-นามสกุล หรือตำแหน่ง:
                </label>
                <input
                  type="text"
                  placeholder="เช่น เภสัชกร/พยาบาลวิชาชีพ รพ.ดอนพุด"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading || !isSuperAdmin}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-medium py-2 text-xs shadow-xs transition"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isLoading ? 'กำลังบันทึก...' : 'บันทึกแต่งตั้งผู้ดูแลระบบ'}</span>
              </button>
            </form>
          </div>

          {/* System Health / Cloud Specs */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs space-y-2">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-teal-600" />
              ข้อมูลระบบคลาวด์และการสำรองข้อมูล
            </h4>
            <div className="space-y-1.5 text-slate-600 text-[11px]">
              <div className="flex justify-between">
                <span>Firebase Project:</span>
                <span className="font-mono font-bold text-teal-800">upakorn-b68e3</span>
              </div>
              <div className="flex justify-between">
                <span>Database ID:</span>
                <span className="font-mono text-slate-700">ai-studio-95eda797-...</span>
              </div>
              <div className="flex justify-between">
                <span>อุปกรณ์ทั้งหมด:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {equipment.length} ชิ้น
                </span>
              </div>
              <div className="flex justify-between">
                <span>รายการยืมสะสม:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {loans.length} รายการ
                </span>
              </div>
              <div className="flex justify-between">
                <span>สถานที่จัดเก็บ:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {systemSettings.locations.length} แห่ง
                </span>
              </div>
              <div className="flex justify-between">
                <span>การคุ้มครองข้อมูล:</span>
                <span className="text-emerald-700 font-medium">PDPA ๒๕๖๒ พร้อมใช้งาน</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
