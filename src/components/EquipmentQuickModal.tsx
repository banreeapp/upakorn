import React from 'react';
import { MedicalEquipment, LoanRecord } from '../types';
import { EquipmentStatusBadge } from './EquipmentManagement';
import { StatusBadge } from './DashboardView';
import { formatThaiDate, getDaysRemaining } from '../utils/pdpa';
import { getEffectiveCalibrationStatus } from '../services/dbService';
import { CalibrationBadge } from './EquipmentMaintenanceModal';
import {
  X,
  MapPin,
  HeartHandshake,
  QrCode,
  Calendar,
  FileText,
  CheckCircle2,
  Wrench,
  ArrowRight,
} from 'lucide-react';

interface EquipmentQuickModalProps {
  equipment: MedicalEquipment;
  loans: LoanRecord[];
  onClose: () => void;
  onBorrowItem: (equipId: string) => void;
  onOpenLoanDetail: (loan: LoanRecord) => void;
  onOpenQRCode: (equipment: MedicalEquipment) => void;
  onOpenMaintenance?: (equipment: MedicalEquipment) => void;
}

export const EquipmentQuickModal: React.FC<EquipmentQuickModalProps> = ({
  equipment,
  loans,
  onClose,
  onBorrowItem,
  onOpenLoanDetail,
  onOpenQRCode,
  onOpenMaintenance,
}) => {
  // Find active (non-terminal) loan for this equipment
  const activeLoan = loans.find(
    (l) =>
      l.equipmentId === equipment.id &&
      (l.status === 'pending_approval' ||
        l.status === 'approved' ||
        l.status === 'delivered')
  );

  const daysCheck = activeLoan
    ? getDaysRemaining(activeLoan.expectedReturnDate)
    : null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 backdrop-blur-xs flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50">
          <div>
            <div className="font-mono tabular-nums text-xs font-bold text-teal-700">
              {equipment.code}
            </div>
            <h3 className="font-bold text-slate-900 text-base font-['Prompt'] mt-0.5">
              ข้อมูลอุปกรณ์และการดำเนินการด่วน
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Primary Equipment Identity & Status */}
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <h4 className="text-lg font-bold text-slate-900 font-['Prompt'] leading-snug">
                {equipment.name}
              </h4>
              <div className="shrink-0">
                <EquipmentStatusBadge status={equipment.status} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{equipment.category}</span>
              {equipment.serialNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">S/N: {equipment.serialNumber}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                <MapPin className="w-3.5 h-3.5 text-teal-600" />
                {equipment.location}
              </span>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Condition & Notes */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">สภาพอุปกรณ์:</span>
              <span className="font-medium text-slate-800 text-right">{equipment.condition}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">สถานะสอบเทียบ:</span>
              <CalibrationBadge status={getEffectiveCalibrationStatus(equipment)} />
            </div>
            {equipment.notes && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-500 shrink-0">รายละเอียดเพิ่มเติม:</span>
                <span className="text-slate-600 text-right">{equipment.notes}</span>
              </div>
            )}
          </div>

          {/* Active Loan Section (if reserved/borrowed) */}
          {activeLoan && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-teal-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-teal-700" />
                  รายการยืมที่กำลังดำเนินการ ({activeLoan.requestNo})
                </span>
                <StatusBadge status={activeLoan.status} />
              </div>

              <div className="space-y-1 text-slate-700">
                <div>
                  <span className="text-slate-500">ผู้ป่วย: </span>
                  <strong>{activeLoan.patientName}</strong>
                  <span> · ต.{activeLoan.subdistrict}</span>
                </div>
                <div>
                  <span className="text-slate-500">ผู้ยืม/ผู้ดูแล: </span>
                  <span>{activeLoan.caregiverName} ({activeLoan.caregiverRelation})</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    กำหนดส่งคืน: <strong>{formatThaiDate(activeLoan.expectedReturnDate)}</strong>
                  </span>
                  {activeLoan.status === 'delivered' && daysCheck && (
                    <span
                      className={`font-semibold ${
                        daysCheck.isOverdue ? 'text-rose-600' : 'text-teal-800'
                      }`}
                    >
                      {daysCheck.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Contextual Workflow Action */}
          <div className="space-y-2.5 pt-1">
            {equipment.status === 'available' && (
              <button
                type="button"
                onClick={() => onBorrowItem(equipment.id)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-3 text-sm font-semibold shadow-xs transition"
              >
                <HeartHandshake className="w-4 h-4" />
                <span>ยื่นขอยืมอุปกรณ์ชิ้นนี้ทันที</span>
              </button>
            )}

            {activeLoan && (
              <button
                type="button"
                onClick={() => onOpenLoanDetail(activeLoan)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-3 text-sm font-semibold shadow-xs transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {activeLoan.status === 'pending_approval'
                    ? 'เปิดพิจารณาอนุมัติคำขอ'
                    : activeLoan.status === 'approved'
                    ? 'บันทึกการส่งมอบและเซ็นชื่อ'
                    : 'บันทึกรับคืน / ดูรายละเอียดการยืม'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {equipment.status === 'maintenance' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <Wrench className="w-4 h-4 shrink-0" />
                <span>อุปกรณ์นี้อยู่ระหว่างซ่อมบำรุง/ตรวจสภาพ ยังไม่สามารถให้ยืมได้</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onOpenMaintenance && (
                <button
                  type="button"
                  onClick={() => onOpenMaintenance(equipment)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 px-3 py-2.5 text-xs font-semibold transition"
                >
                  <Wrench className="w-4 h-4 text-sky-700" />
                  <span>ประวัติซ่อมบำรุง / สอบเทียบ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenQRCode(equipment)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2.5 text-xs font-semibold transition ${
                  onOpenMaintenance ? '' : 'sm:col-span-2'
                }`}
              >
                <QrCode className="w-4 h-4 text-teal-700" />
                <span>ดู / พิมพ์ QR Code</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
