import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { MedicalEquipment } from '../types';
import { parseEquipmentLookupFromScan } from '../utils/qrcode';
import {
  X,
  Camera,
  Upload,
  Search,
  AlertCircle,
  QrCode,
  RefreshCw,
} from 'lucide-react';

interface QRScannerModalProps {
  equipment: MedicalEquipment[];
  onClose: () => void;
  onDetectedEquipment: (equipment: MedicalEquipment) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  equipment,
  onClose,
  onDetectedEquipment,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'denied' | 'unavailable'>('starting');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [manualCode, setManualCode] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const findMatchingEquipment = (rawPayload: string): MedicalEquipment | undefined => {
    const parsed = parseEquipmentLookupFromScan(rawPayload);
    return equipment.find((item) => {
      if (parsed.equipId && item.id === parsed.equipId) return true;
      if (parsed.code && item.code.toLowerCase() === parsed.code.toLowerCase()) return true;
      return false;
    });
  };

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      stopCamera();
      setCameraState('starting');
      setErrorMsg('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) setCameraState('unavailable');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        setCameraState('active');

        const scanFrame = () => {
          if (cancelled) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (vid && canvas && vid.readyState === vid.HAVE_ENOUGH_DATA) {
            const width = vid.videoWidth;
            const height = vid.videoHeight;
            if (width > 0 && height > 0) {
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, width, height);
                const imageData = ctx.getImageData(0, 0, width, height);
                const result = jsQR(imageData.data, width, height, {
                  inversionAttempts: 'attemptBoth',
                });
                if (result && result.data) {
                  const found = findMatchingEquipment(result.data);
                  if (found) {
                    stopCamera();
                    onDetectedEquipment(found);
                    return;
                  } else {
                    setErrorMsg(
                      `พบ QR Code (${result.data.slice(0, 45)}) แต่ไม่ตรงกับอุปกรณ์ในคลัง อ.ดอนพุด`
                    );
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
            setCameraState('denied');
          } else {
            setCameraState('unavailable');
          }
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const result = jsQR(imageData.data, img.width, img.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (result && result.data) {
          const found = findMatchingEquipment(result.data);
          if (found) {
            stopCamera();
            onDetectedEquipment(found);
          } else {
            setErrorMsg('อ่านภาพ QR Code สำเร็จ แต่ไม่พบอุปกรณ์ที่ตรงกันในระบบ');
          }
        } else {
          setErrorMsg('ไม่พบ QR Code ในรูปภาพที่เลือก กรุณาลองภาพที่คมชัดกว่านี้');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!manualCode.trim()) return;
    const found = findMatchingEquipment(manualCode.trim());
    if (found) {
      stopCamera();
      onDetectedEquipment(found);
    } else {
      setErrorMsg(`ไม่พบอุปกรณ์รหัส "${manualCode.trim()}" ในคลัง อ.ดอนพุด`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 backdrop-blur-xs flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-teal-700" />
            <h3 className="font-bold text-slate-800 text-base font-['Prompt']">
              สแกน QR Code อุปกรณ์
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Camera Viewport */}
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-square max-h-72 w-full flex items-center justify-center border border-slate-300">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraState === 'active' ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraState === 'active' && (
              <>
                {/* Scanning target frame */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-teal-400 rounded-2xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                </div>
                <button
                  type="button"
                  onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 text-white px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-800 transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>สลับกล้อง</span>
                </button>
              </>
            )}

            {cameraState === 'starting' && (
              <div className="text-center text-slate-300 p-6 space-y-2">
                <Camera className="w-8 h-8 mx-auto animate-pulse text-teal-400" />
                <p className="text-xs">กำลังเปิดกล้องสำหรับสแกน...</p>
              </div>
            )}

            {(cameraState === 'denied' || cameraState === 'unavailable') && (
              <div className="text-center text-slate-200 p-6 space-y-2">
                <QrCode className="w-10 h-10 mx-auto text-slate-400" />
                <p className="text-xs font-semibold">
                  {cameraState === 'denied'
                    ? 'ไม่ได้รับอนุญาตให้เข้าถึงกล้อง'
                    : 'ไม่พบกล้องบนอุปกรณ์นี้'}
                </p>
                <p className="text-[11px] text-slate-400">
                  คุณสามารถอัปโหลดภาพถ่าย QR Code หรือพิมพ์รหัสครุภัณฑ์ด้านล่างแทนได้ทันที
                </p>
              </div>
            )}
          </div>

          {/* Image File Upload Fallback */}
          <div className="flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <Upload className="w-4 h-4 text-teal-700" />
              <span>เลือกรูปภาพ QR Code จากเครื่อง</span>
            </button>
          </div>

          {/* Manual Asset Code Lookup */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-200 space-y-2">
            <label className="text-xs font-medium text-slate-700 block">
              หรือค้นหาด้วยรหัสครุภัณฑ์โดยตรง
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="เช่น DP-BED-001"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs font-mono uppercase focus:border-teal-500 focus:outline-hidden"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold transition whitespace-nowrap"
              >
                เปิดข้อมูล
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
