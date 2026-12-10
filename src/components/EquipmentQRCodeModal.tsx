import React, { useEffect, useState } from 'react';
import { MedicalEquipment } from '../types';
import {
  generateQrDataUrl,
  getEquipmentQrUrl,
  renderEquipmentStickerPng,
} from '../utils/qrcode';
import {
  X,
  Download,
  Printer,
  Copy,
  Check,
  MapPin,
  QrCode,
  ExternalLink,
} from 'lucide-react';

interface EquipmentQRCodeModalProps {
  equipment: MedicalEquipment;
  onClose: () => void;
  onOpenQuickAction?: (equipment: MedicalEquipment) => void;
}

export const EquipmentQRCodeModal: React.FC<EquipmentQRCodeModalProps> = ({
  equipment,
  onClose,
  onOpenQuickAction,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState('');

  const targetUrl = getEquipmentQrUrl(equipment);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(targetUrl, 360)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        if (active) {
          setError('ไม่สามารถสร้าง QR Code ได้: ' + (err instanceof Error ? err.message : String(err)));
        }
      });
    return () => {
      active = false;
    };
  }, [targetUrl]);

  const handleDownloadPng = async () => {
    setIsDownloading(true);
    setError('');
    try {
      const pngDataUrl = await renderEquipmentStickerPng(equipment);
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = `QR-${equipment.code}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError('ไม่สามารถดาวน์โหลดไฟล์ PNG ได้: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(targetUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* Interactive Modal (hidden when printing) */}
      <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 backdrop-blur-xs flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50">
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-teal-700" />
              <h3 className="font-bold text-slate-800 text-base font-['Prompt']">
                QR Code ประจำอุปกรณ์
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
          <div className="p-6 space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {error}
              </div>
            )}

            {/* Sticker Preview Card */}
            <div className="mx-auto max-w-[300px] rounded-xl border border-slate-300 bg-white overflow-hidden shadow-xs">
              <div className="bg-teal-700 text-white text-center py-2 px-3">
                <p className="text-xs font-bold font-['Prompt']">
                  ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
                </p>
                <p className="text-[10px] text-teal-100">
                  สแกนเพื่อตรวจสถานะ · ยืม · ส่งมอบ · รับคืน
                </p>
              </div>

              <div className="p-4 flex flex-col items-center text-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code สำหรับ ${equipment.code}`}
                    className="w-48 h-48 object-contain"
                  />
                ) : (
                  <div className="w-48 h-48 bg-slate-100 rounded-lg animate-pulse flex items-center justify-center text-xs text-slate-400">
                    กำลังสร้าง QR...
                  </div>
                )}

                <div className="w-full border-t border-slate-200 pt-3 mt-2 space-y-1">
                  <div className="font-mono tabular-nums text-base font-bold text-teal-800 tracking-wide">
                    {equipment.code}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 leading-snug">
                    {equipment.name}
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center justify-center gap-1 pt-0.5">
                    <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                    <span>{equipment.location}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Deep-link preview & quick test */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                <span className="truncate font-mono text-[11px] text-slate-500">
                  {targetUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium shrink-0 whitespace-nowrap"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกลิงก์</span>
                    </>
                  )}
                </button>
              </div>

              {onOpenQuickAction && (
                <button
                  type="button"
                  onClick={() => onOpenQuickAction(equipment)}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 py-1.5 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>เปิดดูหน้าข้อมูลและยืม-คืนด่วนของอุปกรณ์ชิ้นนี้</span>
                </button>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              <span>พิมพ์สติกเกอร์ใบนี้</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl || isDownloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-50 transition whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{isDownloading ? 'กำลังสร้างไฟล์...' : 'ดาวน์โหลดรูป PNG'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Single Label Sheet */}
      <div className="print-only p-6 bg-white text-slate-900">
        <div className="w-[85mm] mx-auto border-2 border-dashed border-slate-400 rounded-lg overflow-hidden bg-white">
          <div className="bg-teal-800 text-white text-center py-2 px-3 print:bg-slate-900">
            <p className="text-xs font-bold font-['Prompt']">
              ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
            </p>
            <p className="text-[9px]">สแกนเพื่อดูสถานะ · ยืม · ส่งมอบ · รับคืน</p>
          </div>
          <div className="p-4 flex flex-col items-center text-center">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code ${equipment.code}`}
                className="w-44 h-44 object-contain"
              />
            )}
            <div className="w-full border-t border-slate-300 pt-2.5 mt-2 space-y-1">
              <div className="font-mono tabular-nums text-base font-bold text-slate-900">
                {equipment.code}
              </div>
              <div className="text-xs font-bold text-slate-900 leading-snug">
                {equipment.name}
              </div>
              <div className="text-[11px] text-slate-700">
                สถานที่จัดเก็บ: {equipment.location}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
