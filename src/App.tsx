/**
 * ระบบยืมคืนอุปกรณ์ อ.ดอนพุด
 * ระบบบริหารจัดการการยืม การอนุมัติ การส่งมอบ และการรับคืนอุปกรณ์การแพทย์สำหรับผู้ป่วย
 * อำเภอดอนพุด จังหวัดสระบุรี
 * ฐานข้อมูล: Firebase Firestore (Project: upakorn-b68e3)
 * ผู้ดูแลระบบสูงสุด (Super Admin): UID qhn0gWsCoAoQkCjfTGEA
 */

import React, { useState, useEffect, useRef } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  MedicalEquipment,
  LoanRecord,
  AuditLog,
  AdminRecord,
  AppUser,
  SystemSettings,
  MaintenanceLog,
  ReminderLog,
} from './types';
import {
  subscribeToEquipment,
  subscribeToLoans,
  subscribeToAuditLogs,
  subscribeToAdmins,
  subscribeToSystemSettings,
  subscribeToMaintenanceLogs,
  subscribeToReminderLogs,
  seedInitialEquipmentIfEmpty,
  SUPER_ADMIN_UID,
  DEFAULT_SYSTEM_SETTINGS,
} from './services/dbService';
import { getDaysRemaining } from './utils/pdpa';
import { testConnection } from './firebase';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { LoanManagement } from './components/LoanManagement';
import { EquipmentManagement } from './components/EquipmentManagement';
import { AuditLogView } from './components/AuditLogView';
import { AdminManagement } from './components/AdminManagement';
import { LoanDetailModal } from './components/LoanDetailModal';
import { LoanAgreementPrint } from './components/LoanAgreementPrint';
import { NewLoanModal } from './components/NewLoanModal';
import { QRScannerModal } from './components/QRScannerModal';
import { EquipmentQuickModal } from './components/EquipmentQuickModal';
import { EquipmentQRCodeModal } from './components/EquipmentQRCodeModal';
import { MonthlyReportPrintModal } from './components/MonthlyReportPrintModal';
import { DeploymentGuideModal } from './components/DeploymentGuideModal';
import { EquipmentMaintenanceModal } from './components/EquipmentMaintenanceModal';
import { ReminderCenterView } from './components/ReminderCenterView';
import { ReturnReminderModal } from './components/ReturnReminderModal';
import {
  Layers,
  FileText,
  Package,
  Activity,
  PlusCircle,
  Database,
  ShieldCheck,
  Crown,
  Phone,
  BookOpen,
  Bell,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'loans' | 'equipment' | 'reminders' | 'new_loan' | 'audit' | 'admin'
  >('overview');

  const [equipment, setEquipment] = useState<MedicalEquipment[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([]);
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  // Current session user initialized with Super Administrator credentials
  const [currentUser, setCurrentUser] = useState<AppUser>({
    uid: SUPER_ADMIN_UID,
    role: 'super_admin',
    name: 'ผู้ดูแลระบบ อ.ดอนพุด (Super Admin)',
    department: 'ศูนย์ประสานงานเทคโนโลยีสารสนเทศ อ.ดอนพุด',
    isSuperAdmin: true,
  });

  // Modal states
  const [selectedLoan, setSelectedLoan] = useState<LoanRecord | null>(null);
  const [reminderLoan, setReminderLoan] = useState<LoanRecord | null>(null);
  const [printLoan, setPrintLoan] = useState<LoanRecord | null>(null);
  const [showNewLoanModal, setShowNewLoanModal] = useState(false);
  const [preselectedEquipId, setPreselectedEquipId] = useState<string | undefined>();
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [quickEquipId, setQuickEquipId] = useState<string | null>(null);
  const [quickQrEquip, setQuickQrEquip] = useState<MedicalEquipment | null>(null);
  const [showMonthlyReportModal, setShowMonthlyReportModal] = useState(false);
  const [showDeploymentGuideModal, setShowDeploymentGuideModal] = useState(false);
  const [quickMaintEquipId, setQuickMaintEquipId] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const handledDeepLinkRef = useRef(false);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // Initialize and subscribe
  useEffect(() => {
    // 1. Test server connection
    testConnection();

    // 2. Seed initial equipment and super admin in Firestore
    seedInitialEquipmentIfEmpty();

    // 3. Real-time subscriptions
    const unsubEquip = subscribeToEquipment((items) => {
      setEquipment(items);
      setLastSyncedAt(new Date().toISOString());
    });
    const unsubLoans = subscribeToLoans((items) => {
      setLoans(items);
      setLastSyncedAt(new Date().toISOString());
    });
    const unsubLogs = subscribeToAuditLogs((items) => setAuditLogs(items));
    const unsubAdmins = subscribeToAdmins((items) => setAdmins(items));
    const unsubSettings = subscribeToSystemSettings((settings) => setSystemSettings(settings));
    const unsubMaintenance = subscribeToMaintenanceLogs((items) => setMaintenanceLogs(items));
    const unsubReminders = subscribeToReminderLogs(
      (items) => setReminderLogs(items),
      (ts) => setLastSyncedAt(ts)
    );

    return () => {
      unsubEquip();
      unsubLoans();
      unsubLogs();
      unsubAdmins();
      unsubSettings();
      unsubMaintenance();
      unsubReminders();
    };
  }, []);

  // Resolve QR deep-link (?equipId=... or ?code=...) once equipment loads
  useEffect(() => {
    if (handledDeepLinkRef.current || equipment.length === 0) return;

    const params = new URLSearchParams(window.location.search);
    const equipIdParam = params.get('equipId');
    const codeParam = params.get('code');

    if (equipIdParam || codeParam) {
      const matched = equipment.find(
        (item) =>
          (equipIdParam && item.id === equipIdParam) ||
          (codeParam && item.code.toLowerCase() === codeParam.toLowerCase())
      );
      handledDeepLinkRef.current = true;
      if (matched) {
        setActiveTab('equipment');
        setQuickEquipId(matched.id);
      }
    }
  }, [equipment]);

  const quickInspectEquip = quickEquipId
    ? equipment.find((item) => item.id === quickEquipId) || null
    : null;

  const pendingLoansCount = loans.filter((l) => l.status === 'pending_approval').length;
  const reminderAlertCount = loans.filter((l) => {
    if (l.status !== 'delivered') return false;
    const check = getDaysRemaining(l.expectedReturnDate);
    return check.isOverdue || check.days <= 7;
  }).length;

  const handleOpenBorrowItem = (equipId: string) => {
    setPreselectedEquipId(equipId);
    setShowNewLoanModal(true);
  };

  const handleOpenNewLoanGeneral = () => {
    setPreselectedEquipId(undefined);
    setShowNewLoanModal(true);
  };

  const handleCloseQuickEquip = () => {
    setQuickEquipId(null);
    if (window.location.search.includes('equipId=') || window.location.search.includes('code=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const content = (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {mapsQuotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        pendingCount={pendingLoansCount}
        reminderAlertCount={reminderAlertCount}
        onOpenNewLoan={handleOpenNewLoanGeneral}
        onOpenScanner={() => setShowScannerModal(true)}
        systemSettings={systemSettings}
      />

      {/* Main Container */}
      <main
        className={`${
          showMonthlyReportModal || showDeploymentGuideModal || Boolean(printLoan)
            ? 'no-print '
            : ''
        }flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6 pb-24 lg:pb-12`}
      >
        {activeTab === 'overview' && (
          <DashboardView
            equipment={equipment}
            loans={loans}
            reminderLogs={reminderLogs}
            lastSyncedAt={lastSyncedAt}
            onSelectLoan={(loan) => setSelectedLoan(loan)}
            onOpenReminder={(loan) => setReminderLoan(loan)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenNewLoan={handleOpenNewLoanGeneral}
            onOpenScanner={() => setShowScannerModal(true)}
            onOpenMonthlyReport={() => setShowMonthlyReportModal(true)}
            currentUser={currentUser}
            systemSettings={systemSettings}
          />
        )}

        {activeTab === 'loans' && (
          <LoanManagement
            loans={loans}
            reminderLogs={reminderLogs}
            onSelectLoan={(loan) => setSelectedLoan(loan)}
            onOpenReminder={(loan) => setReminderLoan(loan)}
            onOpenNewLoan={handleOpenNewLoanGeneral}
            onOpenPrint={(loan) => setPrintLoan(loan)}
            onOpenMonthlyReport={() => setShowMonthlyReportModal(true)}
            currentUser={currentUser}
          />
        )}

        {activeTab === 'equipment' && (
          <EquipmentManagement
            equipment={equipment}
            maintenanceLogs={maintenanceLogs}
            onBorrowItem={handleOpenBorrowItem}
            onOpenScanner={() => setShowScannerModal(true)}
            onQuickInspect={(item) => setQuickEquipId(item.id)}
            currentUser={currentUser}
            locations={systemSettings.locations}
          />
        )}

        {activeTab === 'reminders' && (
          <ReminderCenterView
            loans={loans}
            reminderLogs={reminderLogs}
            currentUser={currentUser}
            onOpenReminder={(loan) => setReminderLoan(loan)}
            onSelectLoan={(loan) => setSelectedLoan(loan)}
          />
        )}

        {activeTab === 'audit' && <AuditLogView logs={auditLogs} />}

        {activeTab === 'admin' && (
          <AdminManagement
            admins={admins}
            currentUser={currentUser}
            onSetCurrentUser={setCurrentUser}
            equipment={equipment}
            loans={loans}
            auditLogs={auditLogs}
            systemSettings={systemSettings}
            onOpenDeploymentGuide={() => setShowDeploymentGuideModal(true)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 z-40 shadow-lg">
        <div className="flex items-center justify-around">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition ${
              activeTab === 'overview'
                ? 'text-teal-700 font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-5 h-5 mb-0.5" />
            <span>ภาพรวม</span>
          </button>

          <button
            onClick={() => setActiveTab('loans')}
            className={`relative flex flex-col items-center py-1 px-2 text-[10px] font-medium transition ${
              activeTab === 'loans'
                ? 'text-teal-700 font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-5 h-5 mb-0.5" />
            <span>ยืม-คืน</span>
            {pendingLoansCount > 0 && (
              <span className="absolute top-0 right-1 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          {/* Quick Floating Center Button */}
          <button
            onClick={handleOpenNewLoanGeneral}
            className="flex flex-col items-center -mt-5 bg-teal-600 text-white rounded-full p-2.5 shadow-md shadow-teal-600/30 active:scale-95 transition"
          >
            <PlusCircle className="w-6 h-6" />
          </button>

          <button
            onClick={() => setActiveTab('equipment')}
            className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition ${
              activeTab === 'equipment'
                ? 'text-teal-700 font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Package className="w-5 h-5 mb-0.5" />
            <span>คลังอุปกรณ์</span>
          </button>

          <button
            onClick={() => setActiveTab('reminders')}
            className={`relative flex flex-col items-center py-1 px-2 text-[10px] font-medium transition ${
              activeTab === 'reminders'
                ? 'text-teal-700 font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bell className="w-5 h-5 mb-0.5" />
            <span>แจ้งเตือน</span>
            {reminderAlertCount > 0 && (
              <span className="absolute top-0 right-1 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('admin')}
            className={`flex flex-col items-center py-1 px-2 text-[10px] font-medium transition ${
              activeTab === 'admin'
                ? 'text-amber-700 font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Crown className="w-5 h-5 mb-0.5 text-amber-500" />
            <span>แอดมิน</span>
          </button>
        </div>
      </nav>

      {/* Footer */}
      <footer className="no-print bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="font-semibold text-slate-800 font-['Prompt']">
              {systemSettings.appName} · {systemSettings.organizationName}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {systemSettings.serviceNetworkLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
              <Database className="w-3.5 h-3.5" />
              Firebase Project: upakorn-b68e3
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              <Crown className="w-3 h-3 text-amber-600" />
              Admin UID: {SUPER_ADMIN_UID}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              มาตรฐาน PDPA ๒๕๖๒
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <Phone className="w-3 h-3 text-slate-400" />
              โทร {systemSettings.contactPhone}
            </span>
            <button
              type="button"
              onClick={() => setShowDeploymentGuideModal(true)}
              className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-semibold bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-lg border border-teal-200 transition"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>คู่มือติดตั้ง รพ.สต.</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Loan Detail Modal */}
      {selectedLoan && (
        <LoanDetailModal
          loan={loans.find((l) => l.id === selectedLoan.id) || selectedLoan}
          reminderLogs={reminderLogs}
          onOpenReminder={(loan) => setReminderLoan(loan)}
          onClose={() => setSelectedLoan(null)}
          onOpenPrint={(loan) => {
            setSelectedLoan(null);
            setPrintLoan(loan);
          }}
          currentUser={currentUser}
        />
      )}

      {/* Return Reminder (LINE / SMS) Composer Modal */}
      {reminderLoan && (
        <ReturnReminderModal
          loan={loans.find((l) => l.id === reminderLoan.id) || reminderLoan}
          reminderLogs={reminderLogs}
          currentUser={currentUser}
          systemSettings={systemSettings}
          onClose={() => setReminderLoan(null)}
        />
      )}

      {/* Printable Loan Agreement Modal */}
      {printLoan && (
        <LoanAgreementPrint
          loan={printLoan}
          onClose={() => setPrintLoan(null)}
          systemSettings={systemSettings}
        />
      )}

      {/* New Loan Request Modal */}
      {showNewLoanModal && (
        <NewLoanModal
          equipment={equipment}
          preselectedEquipmentId={preselectedEquipId}
          onClose={() => {
            setShowNewLoanModal(false);
            setPreselectedEquipId(undefined);
          }}
          currentUser={currentUser}
          systemSettings={systemSettings}
        />
      )}

      {/* QR Scanner Modal */}
      {showScannerModal && (
        <QRScannerModal
          equipment={equipment}
          onClose={() => setShowScannerModal(false)}
          onDetectedEquipment={(found) => {
            setShowScannerModal(false);
            setQuickEquipId(found.id);
          }}
        />
      )}

      {/* Equipment Quick-Action Modal (from QR Scan / Deep-link) */}
      {quickInspectEquip && (
        <EquipmentQuickModal
          equipment={quickInspectEquip}
          loans={loans}
          onClose={handleCloseQuickEquip}
          onBorrowItem={(equipId) => {
            handleCloseQuickEquip();
            handleOpenBorrowItem(equipId);
          }}
          onOpenLoanDetail={(loan) => {
            handleCloseQuickEquip();
            setSelectedLoan(loan);
          }}
          onOpenQRCode={(item) => {
            handleCloseQuickEquip();
            setQuickQrEquip(item);
          }}
          onOpenMaintenance={(item) => {
            handleCloseQuickEquip();
            setQuickMaintEquipId(item.id);
          }}
        />
      )}

      {/* Individual QR Code Modal (triggered from Quick-Action) */}
      {quickQrEquip && (
        <EquipmentQRCodeModal
          equipment={quickQrEquip}
          onClose={() => setQuickQrEquip(null)}
          onOpenQuickAction={(item) => {
            setQuickQrEquip(null);
            setQuickEquipId(item.id);
          }}
        />
      )}

      {/* Monthly Valuation & Loan Summary Report Print/PDF Modal */}
      {showMonthlyReportModal && (
        <MonthlyReportPrintModal
          equipment={equipment}
          loans={loans}
          systemSettings={systemSettings}
          currentUser={currentUser}
          onClose={() => setShowMonthlyReportModal(false)}
        />
      )}

      {/* Installation & Multi-Site Deployment Guide Modal */}
      {showDeploymentGuideModal && (
        <DeploymentGuideModal
          systemSettings={systemSettings}
          onClose={() => setShowDeploymentGuideModal(false)}
        />
      )}

      {/* Maintenance & Calibration Log Modal (opened from QR Quick Inspect) */}
      {quickMaintEquipId && (() => {
        const target = equipment.find((e) => e.id === quickMaintEquipId);
        if (!target) return null;
        return (
          <EquipmentMaintenanceModal
            equipment={target}
            logs={maintenanceLogs}
            currentUser={currentUser}
            onClose={() => setQuickMaintEquipId(null)}
          />
        );
      })()}
    </div>
  );

  if (!mapsApiKey) {
    return content;
  }

  return (
    <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="th" region="TH">
      {content}
    </APIProvider>
  );
}
