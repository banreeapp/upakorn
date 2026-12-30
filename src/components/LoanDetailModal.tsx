import React, { useState } from 'react';
import { LoanRecord, AppUser, ReminderLog } from '../types';
import {
  formatThaiDate,
  formatThaiDateTime,
  maskIdCard,
  formatIdCard,
  maskPhone,
  formatPhone,
  getDaysRemaining,
} from '../utils/pdpa';
import {
  X,
  Printer,
  CheckCircle2,
  AlertCircle,
  Clock,
  HeartHandshake,
  User,
  MapPin,
  Calendar,
  FileCheck,
  Eye,
  EyeOff,
  PenTool,
  RotateCcw,
  Edit2,
  Trash2,
  Save,
  MessageCircle,
} from 'lucide-react';
import {
  approveLoan,
  rejectLoan,
  deliverEquipment,
  returnEquipment,
  updateLoanRecord,
  updateLoanCoordinates,
  deleteLoanRecord,
  SUPER_ADMIN_UID,
} from '../services/dbService';
import { Subdistrict } from '../types';
import { SignaturePad } from './SignaturePad';
import { LocationPickerMap, Coordinates } from './LocationPickerMap';
import confetti from 'canvas-confetti';

interface LoanDetailModalProps {
  loan: LoanRecord;
  onClose: () => void;
  onOpenPrint: (loan: LoanRecord) => void;
  onOpenReminder?: (loan: LoanRecord) => void;
  reminderLogs?: ReminderLog[];
  currentUser: AppUser;
}

export const LoanDetailModal: React.FC<LoanDetailModalProps> = ({
  loan,
  onClose,
  onOpenPrint,
  onOpenReminder,
  reminderLogs = [],
  currentUser,
}) => {
  const loanReminderCount = reminderLogs.filter((r) => r.loanId === loan.id).length;
  // PDPA view toggle for authorized staff
  const [showFullPDPA, setShowFullPDPA] = useState(false);

  // Workflow action dialogs
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showDeliverDialog, setShowDeliverDialog] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [showReturnDialog, setShowReturnDialog] = useState(false);

  // Form states for actions
  const [approverName, setApproverName] = useState(currentUser.name || 'พว. นฤมล ศรีสวัสดิ์');
  const [approvalNotes, setApprovalNotes] = useState('ผู้ป่วยติดเตียงจำเป็นต้องใช้เพื่อฟื้นฟูสมรรถภาพ');
  const [rejectionReason, setRejectionReason] = useState('');

  // Delivery states
  const [delivererName, setDelivererName] = useState(currentUser.name || 'เจ้าหน้าที่ รพ.ดอนพุด');
  const [recipientName, setRecipientName] = useState(loan.caregiverName);
  const [deliveryConditionNotes, setDeliveryConditionNotes] = useState(
    'อุปกรณ์สะอาด ผ่านการตรวจเช็คสภาพพร้อมใช้งาน'
  );
  const [signatureDataUrl, setSignatureDataUrl] = useState(loan.signatureDataUrl || '');

  // Return states
  const [returnerName, setReturnerName] = useState(loan.caregiverName);
  const [returnReceiverName, setReturnReceiverName] = useState(currentUser.name || 'เจ้าหน้าที่คลัง อ.ดอนพุด');
  const [returnCondition, setReturnCondition] = useState<
    'สมบูรณ์ดี' | 'ต้องทำความสะอาด/ฆ่าเชื้อ' | 'ชำรุดเสียหาย'
  >('สมบูรณ์ดี');
  const [returnNotes, setReturnNotes] = useState('ผู้ป่วยอาการดีขึ้น/พ้นความจำเป็น ส่งคืนในสภาพเรียบร้อย');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Admin Edit & Delete states
  const isAdmin =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'admin' ||
    currentUser.uid === SUPER_ADMIN_UID;
  const [showAdminEditDialog, setShowAdminEditDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [editPatientName, setEditPatientName] = useState(loan.patientName);
  const [editPatientIdCard, setEditPatientIdCard] = useState(loan.patientIdCard);
  const [editPatientAge, setEditPatientAge] = useState<number>(loan.patientAge);
  const [editPatientGender, setEditPatientGender] = useState<'ชาย' | 'หญิง'>(loan.patientGender);
  const [editPatientDiagnosis, setEditPatientDiagnosis] = useState(loan.patientDiagnosis);
  const [editPatientAddress, setEditPatientAddress] = useState(loan.patientAddress);
  const [editSubdistrict, setEditSubdistrict] = useState<Subdistrict>(loan.subdistrict);
  const [editLandmark, setEditLandmark] = useState(loan.landmark || '');
  const [editCaregiverName, setEditCaregiverName] = useState(loan.caregiverName);
  const [editCaregiverRelation, setEditCaregiverRelation] = useState(loan.caregiverRelation);
  const [editCaregiverPhone, setEditCaregiverPhone] = useState(loan.caregiverPhone);
  const [editCaregiverLineId, setEditCaregiverLineId] = useState(loan.caregiverLineId || '');
  const [editCaregiverIdCard, setEditCaregiverIdCard] = useState(loan.caregiverIdCard);
  const [editRequestDate, setEditRequestDate] = useState(loan.requestDate);
  const [editExpectedReturnDate, setEditExpectedReturnDate] = useState(loan.expectedReturnDate);
  const [editPurposeNotes, setEditPurposeNotes] = useState(loan.purposeNotes || '');
  const [editStatus, setEditStatus] = useState<LoanRecord['status']>(loan.status);
  const [editCoords, setEditCoords] = useState<Coordinates | null>(
    typeof loan.patientLat === 'number' && typeof loan.patientLng === 'number'
      ? { lat: loan.patientLat, lng: loan.patientLng }
      : null
  );

  // Quick coordinate view/edit states
  const [currentCoords, setCurrentCoords] = useState<Coordinates | null>(
    typeof loan.patientLat === 'number' && typeof loan.patientLng === 'number'
      ? { lat: loan.patientLat, lng: loan.patientLng }
      : null
  );
  const [isEditingCoords, setIsEditingCoords] = useState(false);
  const [draftCoords, setDraftCoords] = useState<Coordinates | null>(currentCoords);
  const [savingCoords, setSavingCoords] = useState(false);

  const daysCheck = getDaysRemaining(loan.expectedReturnDate);

  // Action Handlers
  const handleApprove = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await approveLoan(loan.id, loan.equipmentId, approverName, approvalNotes);
      setShowApproveDialog(false);
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch {}
      onClose();
    } catch (err) {
      setErrorMessage('ไม่สามารถอนุมัติได้: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      alert('กรุณาระบุเหตุผลในการไม่อนุมัติ');
      return;
    }
    setIsLoading(true);
    setErrorMessage('');
    try {
      await rejectLoan(loan.id, loan.equipmentId, currentUser.name, rejectionReason);
      setShowRejectDialog(false);
      onClose();
    } catch (err) {
      setErrorMessage('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeliver = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await deliverEquipment(
        loan.id,
        loan.equipmentId,
        delivererName,
        recipientName,
        deliveryConditionNotes,
        signatureDataUrl
      );
      setShowDeliverDialog(false);
      try {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      } catch {}
      onClose();
    } catch (err) {
      setErrorMessage('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleReturn = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await returnEquipment(
        loan.id,
        loan.equipmentId,
        returnerName,
        returnReceiverName,
        returnCondition,
        returnNotes
      );
      setShowReturnDialog(false);
      try {
        confetti({ particleCount: 70, spread: 80, origin: { y: 0.7 } });
      } catch {}
      onClose();
    } catch (err) {
      setErrorMessage('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdminEdit = () => {
    setEditPatientName(loan.patientName);
    setEditPatientIdCard(loan.patientIdCard);
    setEditPatientAge(loan.patientAge);
    setEditPatientGender(loan.patientGender);
    setEditPatientDiagnosis(loan.patientDiagnosis);
    setEditPatientAddress(loan.patientAddress);
    setEditSubdistrict(loan.subdistrict);
    setEditLandmark(loan.landmark || '');
    setEditCaregiverName(loan.caregiverName);
    setEditCaregiverRelation(loan.caregiverRelation);
    setEditCaregiverPhone(loan.caregiverPhone);
    setEditCaregiverLineId(loan.caregiverLineId || '');
    setEditCaregiverIdCard(loan.caregiverIdCard);
    setEditRequestDate(loan.requestDate);
    setEditExpectedReturnDate(loan.expectedReturnDate);
    setEditPurposeNotes(loan.purposeNotes || '');
    setEditStatus(loan.status);
    setEditCoords(
      typeof loan.patientLat === 'number' && typeof loan.patientLng === 'number'
        ? { lat: loan.patientLat, lng: loan.patientLng }
        : null
    );
    setErrorMessage('');
    setShowAdminEditDialog(true);
  };

  const handleSaveQuickCoords = async () => {
    setSavingCoords(true);
    setErrorMessage('');
    try {
      await updateLoanCoordinates(loan, draftCoords, currentUser.name);
      setCurrentCoords(draftCoords);
      setIsEditingCoords(false);
    } catch (err) {
      setErrorMessage(
        'ไม่สามารถบันทึกพิกัดได้: ' + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setSavingCoords(false);
    }
  };

  const handleSaveAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPatientId = editPatientIdCard.replace(/\D/g, '');
    if (!editPatientName.trim() || !editCaregiverName.trim()) {
      setErrorMessage('กรุณากรอกชื่อผู้ป่วยและชื่อผู้ยืมให้ครบถ้วน');
      return;
    }
    if (cleanPatientId.length !== 13) {
      setErrorMessage('เลขบัตรประชาชนผู้ป่วยต้องมี 13 หลัก');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      await updateLoanRecord(
        loan.id,
        loan,
        {
          patientName: editPatientName.trim(),
          patientIdCard: cleanPatientId,
          patientAge: Number(editPatientAge) || 60,
          patientGender: editPatientGender,
          patientDiagnosis: editPatientDiagnosis.trim(),
          patientAddress: editPatientAddress.trim(),
          subdistrict: editSubdistrict,
          landmark: editLandmark.trim(),
          patientLat: editCoords?.lat,
          patientLng: editCoords?.lng,
          locationPinnedAt: editCoords
            ? loan.locationPinnedAt || new Date().toISOString()
            : undefined,
          caregiverName: editCaregiverName.trim(),
          caregiverRelation: editCaregiverRelation.trim(),
          caregiverPhone: editCaregiverPhone.trim(),
          caregiverLineId: editCaregiverLineId.trim() || undefined,
          caregiverIdCard: editCaregiverIdCard.replace(/\D/g, ''),
          requestDate: editRequestDate,
          expectedReturnDate: editExpectedReturnDate,
          purposeNotes: editPurposeNotes.trim(),
          status: editStatus,
        },
        currentUser.name
      );
      setShowAdminEditDialog(false);
      onClose();
    } catch (err) {
      setErrorMessage('ไม่สามารถแก้ไขข้อมูลได้: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteLoan = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await deleteLoanRecord(loan, currentUser.name);
      setShowDeleteConfirm(false);
      onClose();
    } catch (err) {
      setErrorMessage('ไม่สามารถลบรายการได้: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsLoading(false);
    }
  };

  // Step tracker active index
  const getStepIndex = (status: LoanRecord['status']) => {
    switch (status) {
      case 'pending_approval':
        return 1;
      case 'approved':
        return 2;
      case 'delivered':
        return 3;
      case 'returned':
        return 4;
      case 'rejected':
        return 0;
      default:
        return 1;
    }
  };

  const currentStep = getStepIndex(loan.status);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex justify-center items-start">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden my-3 border border-slate-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                {loan.requestNo}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-slate-800 font-['Prompt']">
                รายละเอียดการยืมอุปกรณ์การแพทย์
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              ผู้ป่วย: {loan.patientName} (ต.{loan.subdistrict} อ.ดอนพุด)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={handleOpenAdminEdit}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-2xs hover:bg-amber-100 transition"
                  title="แก้ไขข้อมูลคำขอ ผู้ป่วย และสถานะ (ผู้ดูแลระบบ)"
                >
                  <Edit2 className="w-3.5 h-3.5 text-amber-700" />
                  <span className="hidden sm:inline">แก้ไขข้อมูล</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 shadow-2xs hover:bg-rose-50 transition"
                  title="ลบรายการคำขอนี้ (ผู้ดูแลระบบ)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">ลบรายการ</span>
                </button>
              </>
            )}
            <button
              onClick={() => onOpenPrint(loan)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition"
              title="พิมพ์ใบยืมและส่งมอบอุปกรณ์"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">พิมพ์สัญญา</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 4-Step Lifecycle Bar */}
          <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="font-semibold text-slate-700">วงจรการยืม-คืน ๔ ขั้นตอน</span>
              <span>สถานะ: <strong className="text-teal-700">{getStatusText(loan.status)}</strong></span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
              {/* Step 1 */}
              <div
                className={`p-2 rounded-lg border transition ${
                  currentStep >= 1 && loan.status !== 'rejected'
                    ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>๑. ยื่นคำขอ</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {formatThaiDate(loan.requestDate)}
                </div>
              </div>

              {/* Step 2 */}
              <div
                className={`p-2 rounded-lg border transition ${
                  currentStep >= 2 && loan.status !== 'rejected'
                    ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>๒. อนุมัติ</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {loan.approvalDate ? formatThaiDate(loan.approvalDate) : 'รออนุมัติ'}
                </div>
              </div>

              {/* Step 3 */}
              <div
                className={`p-2 rounded-lg border transition ${
                  currentStep >= 3 && loan.status !== 'rejected'
                    ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>๓. ส่งมอบ</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {loan.deliveryDate ? formatThaiDate(loan.deliveryDate) : 'รอส่งมอบ'}
                </div>
              </div>

              {/* Step 4 */}
              <div
                className={`p-2 rounded-lg border transition ${
                  currentStep >= 4 && loan.status !== 'rejected'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>๔. รับคืน</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {loan.returnDate ? formatThaiDate(loan.returnDate) : 'ยังไม่ส่งคืน'}
                </div>
              </div>
            </div>

            {loan.status === 'rejected' && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
                <strong>ไม่อนุมัติ:</strong> {loan.rejectionReason || 'ไม่ผ่านเกณฑ์ความจำเป็น'}
              </div>
            )}
          </div>

          {/* Equipment Details Card */}
          <div className="rounded-xl border border-slate-200 p-4 bg-white shadow-2xs">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              อุปกรณ์ที่ยืม
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 block text-[11px]">ชื่ออุปกรณ์</span>
                <span className="font-semibold text-slate-800 text-sm">{loan.equipmentName}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 block text-[11px]">รหัสครุภัณฑ์</span>
                <span className="font-mono font-bold text-teal-700 text-sm">{loan.equipmentCode}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <span className="text-slate-400 block text-[11px]">หมวดหมู่</span>
                <span className="font-medium text-slate-700">{loan.category}</span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-teal-50/50 p-2.5 rounded-lg border border-teal-100">
              <div className="flex items-center gap-1.5 text-teal-900">
                <Calendar className="w-4 h-4 text-teal-600" />
                <span>กำหนดส่งคืน: <strong>{formatThaiDate(loan.expectedReturnDate)}</strong></span>
              </div>
              {loan.status === 'delivered' && (
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    daysCheck.isOverdue
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {daysCheck.label}
                </span>
              )}
            </div>
          </div>

          {/* Patient and Caregiver Details with PDPA Safeguard */}
          <div className="rounded-xl border border-slate-200 p-4 bg-white shadow-2xs">
            <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-4 h-4 text-teal-600" />
                ข้อมูลผู้ป่วยและผู้ยืม (คุ้มครองตาม PDPA)
              </h3>
              <button
                type="button"
                onClick={() => setShowFullPDPA(!showFullPDPA)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-900 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 transition"
              >
                {showFullPDPA ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>ซ่อนข้อมูลส่วนบุคคล</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>แสดงเลขบัตร/เบอร์โทรเต็ม</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Patient info */}
              <div className="space-y-2 border-r-0 md:border-r border-slate-100 pr-0 md:pr-4">
                <h4 className="font-semibold text-slate-800 text-xs bg-slate-50 p-1.5 rounded">
                  ข้อมูลผู้ป่วย
                </h4>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">ชื่อ-นามสกุล:</span>
                  <span className="col-span-2 font-semibold text-slate-800">
                    {loan.patientName} ({loan.patientGender}, {loan.patientAge} ปี)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">เลขบัตร ปชช.:</span>
                  <span className="col-span-2 font-mono font-medium">
                    {showFullPDPA ? formatIdCard(loan.patientIdCard) : maskIdCard(loan.patientIdCard)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">การวินิจฉัย/กลุ่มโรค:</span>
                  <span className="col-span-2 text-slate-800 font-medium">
                    {loan.patientDiagnosis || '-'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">ที่อยู่ใน อ.ดอนพุด:</span>
                  <span className="col-span-2 text-slate-800">
                    <MapPin className="w-3 h-3 text-teal-600 inline mr-1" />
                    {loan.patientAddress} ต.{loan.subdistrict} อ.ดอนพุด จ.สระบุรี
                    {loan.landmark ? ` (${loan.landmark})` : ''}
                  </span>
                </div>
              </div>

              {/* Caregiver/Borrower info */}
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-800 text-xs bg-slate-50 p-1.5 rounded">
                  ข้อมูลผู้ยืม / ญาติผู้ดูแล
                </h4>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">ชื่อผู้ยืม:</span>
                  <span className="col-span-2 font-semibold text-slate-800">
                    {loan.caregiverName}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">ความสัมพันธ์:</span>
                  <span className="col-span-2 text-slate-800">
                    {loan.caregiverRelation}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">เลขบัตร ปชช.:</span>
                  <span className="col-span-2 font-mono">
                    {showFullPDPA ? formatIdCard(loan.caregiverIdCard) : maskIdCard(loan.caregiverIdCard)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-400">เบอร์โทรศัพท์:</span>
                  <span className="col-span-2 font-medium text-teal-800">
                    {showFullPDPA ? formatPhone(loan.caregiverPhone) : maskPhone(loan.caregiverPhone)}
                  </span>
                </div>
                {loan.caregiverLineId && (
                  <div className="grid grid-cols-3 gap-1">
                    <span className="text-slate-400">LINE ID:</span>
                    <span className="col-span-2 font-mono font-medium text-emerald-700">
                      {loan.caregiverLineId}
                    </span>
                  </div>
                )}
                {loan.purposeNotes && (
                  <div className="grid grid-cols-3 gap-1 pt-1">
                    <span className="text-slate-400">วัตถุประสงค์:</span>
                    <span className="col-span-2 text-slate-600 italic">
                      {loan.purposeNotes}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Patient / Borrower Home GPS Coordinate Card */}
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  <span>ตำแหน่งพิกัด GPS บ้านผู้ป่วย / ผู้ยืม (สำหรับนำทางส่งมอบ-รับคืนอุปกรณ์)</span>
                </span>
                {!isEditingCoords ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCoords(currentCoords);
                      setIsEditingCoords(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 px-2.5 py-1 text-[11px] font-semibold transition"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>{currentCoords ? 'อัปเดต / แก้ไขพิกัด' : 'ปักหมุดพิกัดบ้านผู้ป่วย'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCoords(currentCoords);
                        setIsEditingCoords(false);
                      }}
                      className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      disabled={savingCoords}
                      onClick={handleSaveQuickCoords}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-3 py-1 text-[11px] font-semibold shadow-2xs disabled:opacity-60"
                    >
                      <Save className="w-3 h-3" />
                      <span>{savingCoords ? 'กำลังบันทึก...' : 'บันทึกพิกัด'}</span>
                    </button>
                  </div>
                )}
              </div>

              {isEditingCoords ? (
                <LocationPickerMap
                  lat={draftCoords?.lat}
                  lng={draftCoords?.lng}
                  onChange={setDraftCoords}
                  height={220}
                  patientName={loan.patientName}
                  label="เลือกพิกัดบ้านผู้ป่วย / ผู้ยืม"
                />
              ) : currentCoords ? (
                <LocationPickerMap
                  lat={currentCoords.lat}
                  lng={currentCoords.lng}
                  readOnly
                  height={190}
                  patientName={loan.patientName}
                  label="พิกัดบ้านผู้ป่วย / ผู้ยืม"
                />
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                  <span>ยังไม่มีการปักหมุดพิกัด GPS สำหรับรายการนี้ กด &ldquo;ปักหมุดพิกัดบ้านผู้ป่วย&rdquo; เพื่อบันทึกตำแหน่ง</span>
                </div>
              )}
            </div>
          </div>

          {/* Delivery & Signature Section (if delivered or has signature) */}
          {loan.deliveryDate && (
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50 text-xs space-y-2">
              <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                บันทึกการส่งมอบอุปกรณ์
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-slate-400 block text-[11px]">วันที่ส่งมอบ</span>
                  <span className="font-medium text-slate-800">{formatThaiDateTime(loan.deliveryDate)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">ผู้ส่งมอบ</span>
                  <span className="font-medium text-slate-800">{loan.deliveredBy || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">ผู้รับมอบ</span>
                  <span className="font-medium text-slate-800">{loan.receivedBy || '-'}</span>
                </div>
              </div>
              {loan.deliveryConditionNotes && (
                <p className="text-slate-600">
                  <strong>สภาพอุปกรณ์ตอนส่งมอบ:</strong> {loan.deliveryConditionNotes}
                </p>
              )}
              {loan.signatureDataUrl && (
                <div className="pt-2">
                  <span className="text-slate-500 block text-[11px] mb-1">ลายมือชื่อผู้รับมอบ:</span>
                  <div className="bg-white p-2 rounded-lg border border-slate-200 inline-block">
                    <img
                      src={loan.signatureDataUrl}
                      alt="ลายมือชื่อผู้รับมอบ"
                      className="max-h-16 object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Return Record Section (if returned) */}
          {loan.returnDate && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs space-y-2">
              <h4 className="font-semibold text-emerald-900 flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-emerald-700" />
                บันทึกการรับคืนอุปกรณ์
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-slate-500 block text-[11px]">วันที่รับคืน</span>
                  <span className="font-medium text-slate-800">{formatThaiDateTime(loan.returnDate)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">ผู้ส่งคืน</span>
                  <span className="font-medium text-slate-800">{loan.returnedBy}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">ผู้ตรวจรับคืน</span>
                  <span className="font-medium text-slate-800">{loan.receivedReturnBy}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="text-slate-500">สภาพเมื่อรับคืน:</span>
                <span className="font-semibold text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  {loan.returnCondition}
                </span>
                {loan.returnNotes && (
                  <span className="text-slate-600 italic">({loan.returnNotes})</span>
                )}
              </div>
            </div>
          )}

          {/* Action Trigger Bars (Interactive Workflows) */}
          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-bold text-slate-600 mb-3 uppercase tracking-wider">
              การดำเนินการตามสถานะ (Workflow Actions)
            </h4>

            {loan.status === 'pending_approval' && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowApproveDialog(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  อนุมัติคำขอยืม (Step ๒)
                </button>
                <button
                  type="button"
                  onClick={() => setShowRejectDialog(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white text-rose-700 hover:bg-rose-50 px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <X className="w-4 h-4" />
                  ไม่อนุมัติคำขอ
                </button>
              </div>
            )}

            {loan.status === 'approved' && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeliverDialog(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <HeartHandshake className="w-4 h-4" />
                  บันทึกการส่งมอบ & ลงลายเซ็น (Step ๓)
                </button>
              </div>
            )}

            {loan.status === 'delivered' && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowReturnDialog(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  บันทึกการรับคืนอุปกรณ์ (Step ๔)
                </button>
                {onOpenReminder && (
                  <button
                    type="button"
                    onClick={() => onOpenReminder(loan)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#06C755] hover:bg-[#05b04b] text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>แจ้งเตือนคืน (LINE / SMS)</span>
                    {loanReminderCount > 0 && (
                      <span className="bg-white/25 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                        {loanReminderCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenPrint(loan)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 px-4 py-2 text-xs font-semibold shadow-xs transition"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  พิมพ์ใบยืม-ส่งมอบ
                </button>
              </div>
            )}

            {loan.status === 'returned' && (
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  การยืมสิ้นสุดสมบูรณ์และนำอุปกรณ์กลับเข้าคลังแล้ว
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPrint(loan)}
                  className="inline-flex items-center gap-1 text-teal-700 font-medium underline"
                >
                  <Printer className="w-3.5 h-3.5" />
                  พิมพ์ประวัติสัญญายืม
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>

      {/* Approve Dialog */}
      {showApproveDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-800 font-['Prompt'] mb-1">
              ยืนยันการอนุมัติคำขอยืม
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              ใบคำขอ {loan.requestNo} ({loan.equipmentName})
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  ชื่อเจ้าหน้าที่ผู้อนุมัติ:
                </label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  บันทึกเหตุผลความจำเป็น / หมายเหตุ:
                </label>
                <textarea
                  rows={3}
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowApproveDialog(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleApprove}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs disabled:opacity-50"
              >
                {isLoading ? 'กำลังบันทึก...' : 'ยืนยันอนุมัติ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Dialog */}
      {showRejectDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-rose-700 font-['Prompt'] mb-1">
              ไม่อนุมัติคำขอยืมอุปกรณ์
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              ใบคำขอ {loan.requestNo}
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  กรุณาระบุเหตุผลที่ไม่อนุมัติ:
                </label>
                <textarea
                  rows={3}
                  placeholder="เช่น ผู้ป่วยมีอุปกรณ์ประเภทเดียวกันแล้ว หรือไม่ตรงตามข้อบ่งชี้ทางการแพทย์..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-rose-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectDialog(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleReject}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs disabled:opacity-50"
              >
                {isLoading ? 'กำลังบันทึก...' : 'ยืนยันปฏิเสธ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deliver Dialog */}
      {showDeliverDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-800 font-['Prompt'] mb-1">
              บันทึกการส่งมอบอุปกรณ์การแพทย์
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              ส่งมอบ {loan.equipmentName} ({loan.equipmentCode}) ให้ผู้ป่วยในชุมชน
            </p>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    เจ้าหน้าที่ผู้ส่งมอบ:
                  </label>
                  <input
                    type="text"
                    value={delivererName}
                    onChange={(e) => setDelivererName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    ชื่อผู้รับมอบ/ญาติ:
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  สภาพอุปกรณ์ ณ วันส่งมอบ:
                </label>
                <input
                  type="text"
                  value={deliveryConditionNotes}
                  onChange={(e) => setDeliveryConditionNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              {/* Digital signature trigger */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <label className="font-medium text-slate-700">
                    ลายมือชื่อผู้รับมอบ (ลายเซ็นดิจิทัล):
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSignaturePad(true)}
                    className="inline-flex items-center gap-1 text-xs text-teal-700 font-medium hover:underline bg-teal-50 px-2 py-1 rounded"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    {signatureDataUrl ? 'เซ็นชื่อใหม่' : 'กดเพื่อเซ็นชื่อบนหน้าจอ'}
                  </button>
                </div>

                {signatureDataUrl ? (
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 text-center">
                    <img
                      src={signatureDataUrl}
                      alt="ลายเซ็น"
                      className="max-h-20 mx-auto object-contain"
                    />
                    <span className="text-[10px] text-emerald-700 font-medium">✓ บันทึกลายเซ็นเรียบร้อย</span>
                  </div>
                ) : (
                  <div
                    onClick={() => setShowSignaturePad(true)}
                    className="cursor-pointer border-2 border-dashed border-slate-300 rounded-lg p-4 text-center hover:border-teal-400 bg-slate-50"
                  >
                    <PenTool className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                    <span className="text-slate-500">แตะที่นี่เพื่อให้ผู้รับมอบลงลายมือชื่อ</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeliverDialog(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleDeliver}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs disabled:opacity-50"
              >
                {isLoading ? 'กำลังบันทึก...' : 'ยืนยันการส่งมอบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signature Pad Overlay */}
      {showSignaturePad && (
        <SignaturePad
          recipientName={recipientName}
          onSave={(dataUrl) => {
            setSignatureDataUrl(dataUrl);
            setShowSignaturePad(false);
          }}
          onCancel={() => setShowSignaturePad(false)}
        />
      )}

      {/* Return Dialog */}
      {showReturnDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-800 font-['Prompt'] mb-1">
              บันทึกการรับคืนอุปกรณ์การแพทย์
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              รับคืน {loan.equipmentName} ({loan.equipmentCode}) กลับเข้าคลัง
            </p>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    ชื่อผู้ส่งคืน:
                  </label>
                  <input
                    type="text"
                    value={returnerName}
                    onChange={(e) => setReturnerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    เจ้าหน้าที่ผู้ตรวจรับคืน:
                  </label>
                  <input
                    type="text"
                    value={returnReceiverName}
                    onChange={(e) => setReturnReceiverName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  สภาพอุปกรณ์หลังตรวจรับคืน:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['สมบูรณ์ดี', 'ต้องทำความสะอาด/ฆ่าเชื้อ', 'ชำรุดเสียหาย'] as const).map(
                    (cond) => (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => setReturnCondition(cond)}
                        className={`p-2 rounded-lg border text-center transition text-xs font-medium ${
                          returnCondition === cond
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {cond}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  หมายเหตุการรับคืน / ผลการตรวจเช็ค:
                </label>
                <textarea
                  rows={2}
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 text-[11px] text-amber-800">
                💡 เมื่อบันทึกรับคืนแล้ว สถานะอุปกรณ์จะถูกปรับเป็น{' '}
                <strong>
                  {returnCondition === 'ชำรุดเสียหาย'
                    ? 'ชำรุด/ซ่อมบำรุง (Maintenance)'
                    : 'พร้อมให้ยืม (Available)'}
                </strong>{' '}
                ในระบบอัตโนมัติ
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReturnDialog(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleReturn}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs disabled:opacity-50"
              >
                {isLoading ? 'กำลังบันทึก...' : 'ยืนยันรับคืนอุปกรณ์'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Loan Dialog */}
      {showAdminEditDialog && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 my-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-800 font-['Prompt']">
                  แก้ไขข้อมูลคำขอยืม-คืน (ผู้ดูแลระบบ)
                </h3>
                <p className="text-xs text-slate-500">
                  เลขคำขอ <span className="font-mono font-semibold">{loan.requestNo}</span> · {loan.equipmentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminEditDialog(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMessage && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSaveAdminEdit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    ชื่อ-นามสกุล ผู้ป่วย: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editPatientName}
                    onChange={(e) => setEditPatientName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    เลขบัตรประชาชนผู้ป่วย (13 หลัก): <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={17}
                    value={editPatientIdCard}
                    onChange={(e) => setEditPatientIdCard(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">อายุ (ปี):</label>
                  <input
                    type="number"
                    value={editPatientAge}
                    onChange={(e) => setEditPatientAge(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">เพศ:</label>
                  <select
                    value={editPatientGender}
                    onChange={(e) => setEditPatientGender(e.target.value as 'ชาย' | 'หญิง')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-teal-500 focus:outline-hidden"
                  >
                    <option value="ชาย">ชาย</option>
                    <option value="หญิง">หญิง</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ตำบล:</label>
                  <select
                    value={editSubdistrict}
                    onChange={(e) => setEditSubdistrict(e.target.value as Subdistrict)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-teal-500 focus:outline-hidden"
                  >
                    <option value="ดอนพุด">ตำบลดอนพุด</option>
                    <option value="ดงตะงาว">ตำบลดงตะงาว</option>
                    <option value="บ้านหลวง">ตำบลบ้านหลวง</option>
                    <option value="ไผ่หลิ่ว">ตำบลไผ่หลิ่ว</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ที่อยู่:</label>
                  <input
                    type="text"
                    value={editPatientAddress}
                    onChange={(e) => setEditPatientAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-medium text-slate-700 block mb-1">จุดสังเกต / ที่ใกล้เคียง:</label>
                  <input
                    type="text"
                    value={editLandmark}
                    onChange={(e) => setEditLandmark(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div className="sm:col-span-2">
                  <LocationPickerMap
                    lat={editCoords?.lat}
                    lng={editCoords?.lng}
                    onChange={setEditCoords}
                    height={200}
                    patientName={editPatientName || undefined}
                    label="พิกัด GPS บ้านผู้ป่วย / ผู้ยืม"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-medium text-slate-700 block mb-1">การวินิจฉัยโรค:</label>
                  <input
                    type="text"
                    value={editPatientDiagnosis}
                    onChange={(e) => setEditPatientDiagnosis(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    ชื่อผู้ยืม / ญาติผู้ดูแล: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editCaregiverName}
                    onChange={(e) => setEditCaregiverName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ความสัมพันธ์:</label>
                  <input
                    type="text"
                    value={editCaregiverRelation}
                    onChange={(e) => setEditCaregiverRelation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">เบอร์โทรศัพท์:</label>
                  <input
                    type="text"
                    value={editCaregiverPhone}
                    onChange={(e) => setEditCaregiverPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">เลขบัตรประชาชนผู้ยืม:</label>
                  <input
                    type="text"
                    maxLength={17}
                    value={editCaregiverIdCard}
                    onChange={(e) => setEditCaregiverIdCard(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-medium text-slate-700 block mb-1">LINE ID ผู้ยืม / ญาติ (สำหรับแจ้งเตือนกำหนดคืน):</label>
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="เช่น @somchai_care หรือ line_id"
                    value={editCaregiverLineId}
                    onChange={(e) => setEditCaregiverLineId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">วันที่ยื่นคำขอ:</label>
                  <input
                    type="date"
                    value={editRequestDate}
                    onChange={(e) => setEditRequestDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">กำหนดส่งคืน:</label>
                  <input
                    type="date"
                    value={editExpectedReturnDate}
                    onChange={(e) => setEditExpectedReturnDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">สถานะคำขอ:</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as LoanRecord['status'])}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-teal-500 focus:outline-hidden"
                  >
                    <option value="pending_approval">รออนุมัติ</option>
                    <option value="approved">อนุมัติแล้ว-รอส่งมอบ</option>
                    <option value="delivered">ส่งมอบแล้ว-กำลังใช้งาน</option>
                    <option value="returned">รับคืนเข้าคลังแล้ว</option>
                    <option value="rejected">ไม่อนุมัติ</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="font-medium text-slate-700 block mb-1">วัตถุประสงค์ / หมายเหตุ:</label>
                  <input
                    type="text"
                    value={editPurposeNotes}
                    onChange={(e) => setEditPurposeNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdminEditDialog(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isLoading ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Delete Confirmation Dialog */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-rose-700 font-['Prompt']">
              ยืนยันการลบรายการยืม-คืน
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              ต้องการลบรายการคำขอเลขที่ <strong className="font-mono">{loan.requestNo}</strong> ({loan.patientName} · {loan.equipmentCode}) ออกจากระบบหรือไม่? การลบนี้จะคืนสถานะอุปกรณ์ให้พร้อมยืมและบันทึกประวัติในระบบตรวจสอบ
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleDeleteLoan}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs disabled:opacity-50"
              >
                {isLoading ? 'กำลังลบ...' : 'ยืนยันลบรายการ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function getStatusText(status: LoanRecord['status']): string {
  switch (status) {
    case 'pending_approval':
      return 'รอพิจารณาอนุมัติ';
    case 'approved':
      return 'อนุมัติแล้ว - รอส่งมอบ';
    case 'delivered':
      return 'ส่งมอบแล้ว - อยู่ระหว่างยืม';
    case 'returned':
      return 'รับคืนเข้าคลังเรียบร้อย';
    case 'rejected':
      return 'ไม่อนุมัติ';
    default:
      return status;
  }
}
