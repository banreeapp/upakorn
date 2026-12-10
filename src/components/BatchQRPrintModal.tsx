import React, { useEffect, useMemo, useState } from 'react';
import { MedicalEquipment } from '../types';
import {
  generateQrDataUrl,
  getEquipmentQrUrl,
  renderEquipmentStickerPng,
} from '../utils/qrcode';
import {
  X,
  Printer,
  Download,
  CheckSquare,
  Square,
  Search,
  MapPin,
  QrCode,
} from 'lucide-react';

interface BatchQRPrintModalProps {
  equipment: MedicalEquipment[];
  locations: string[];
  onClose: () => void;
}

export const BatchQRPrintModal: React.FC<BatchQRPrintModalProps> = ({
  equipment,
  locations,
  onClose,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    equipment.map((e) => e.id)
  );
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const visibleEquipment = useMemo(() => {
    return equipment.filter((item) => {
      if (locationFilter !== 'all' && item.location !== locationFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [equipment, locationFilter, searchQuery]);

  const selectedEquipment = useMemo(() => {
    const idSet = new Set(selectedIds);
    return equipment.filter((item) => idSet.has(item.id));
  }, [equipment, selectedIds]);

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const entries = await Promise.all(
        equipment.map(async (item) => {
          const url = getEquipmentQrUrl(item);
          const dataUrl = await generateQrDataUrl(url, 240);
          return [item.id, dataUrl] as const;
        })
      );
      if (active) {
        setQrMap(Object.fromEntries(entries));
      }
    };
    generateAll();
    return () => {
      active = false;
    };
  }, [equipment]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    const visibleIds = visibleEquipment.map((e) => e.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleDownloadSinglePng = async (item: MedicalEquipment) => {
    setDownloadingId(item.id);
    try {
      const pngUrl = await renderEquipmentStickerPng(item);
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `QR-${item.code}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* Interactive Batch Configurator & Preview (hidden on print) */}
      <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex justify-center items-start">
        <div className="w-full max-w-6xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-2">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 bg-slate-50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-800 font-['Prompt']">
                  พิมพ์ชุดสติกเกอร์ QR Code อุปกรณ์ (ขนาด A4)
                </h2>
                <p className="text-xs text-slate-500">
                  เลือกอุปกรณ์ที่ต้องการพิมพ์ติดครุภัณฑ์ (เลือกแล้ว {selectedEquipment.length} จาก {equipment.length} ชิ้น)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                disabled={selectedEquipment.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs disabled:opacity-50 transition whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์สติกเกอร์ ({selectedEquipment.length} ใบ) / PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                aria-label="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Selection Controls & Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[80vh]">
            {/* Left Sidebar: Selection Checklist */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 flex flex-col gap-3 bg-slate-50/70 max-h-[42vh] lg:max-h-[78vh]">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="กรองรหัสหรือชื่ออุปกรณ์..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
                />
              </div>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden text-slate-700"
              >
                <option value="all">ทุกสถานที่จัดเก็บ</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  เลือกทั้งหมดที่แสดง ({visibleEquipment.length})
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="font-medium text-slate-500 hover:text-rose-600"
                >
                  ล้างที่เลือก
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {visibleEquipment.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition ${
                        checked
                          ? 'bg-teal-50/80 border-teal-300 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100/70'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-mono tabular-nums font-bold text-teal-800">
                          {item.code}
                        </div>
                        <div className="font-medium text-slate-800 truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {item.location}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Pane: Live A4 Sticker Grid Preview */}
            <div className="lg:col-span-8 p-5 overflow-y-auto bg-slate-100/70 max-h-[45vh] lg:max-h-[78vh]">
              {selectedEquipment.length === 0 ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-300 p-8">
                  <QrCode className="w-10 h-10 text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-600">
                    ยังไม่ได้เลือกอุปกรณ์สำหรับพิมพ์
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    กรุณาติ๊กเลือกอุปกรณ์จากรายการด้านซ้ายเพื่อสร้างตัวอย่างสติกเกอร์
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {selectedEquipment.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-xl border border-dashed border-slate-300 overflow-hidden shadow-2xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="bg-teal-700 text-white text-center py-1.5 px-2">
                          <p className="text-[11px] font-bold font-['Prompt'] truncate">
                            ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
                          </p>
                        </div>

                        <div className="p-3 flex flex-col items-center text-center">
                          {qrMap[item.id] ? (
                            <img
                              src={qrMap[item.id]}
                              alt={`QR ${item.code}`}
                              className="w-32 h-32 object-contain"
                            />
                          ) : (
                            <div className="w-32 h-32 bg-slate-100 rounded animate-pulse" />
                          )}

                          <div className="w-full border-t border-slate-200 pt-2 mt-1.5 space-y-0.5">
                            <div className="font-mono tabular-nums text-xs font-bold text-teal-800">
                              {item.code}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-900 line-clamp-2 leading-tight">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center justify-center gap-1 pt-0.5">
                              <MapPin className="w-2.5 h-2.5 text-teal-600 shrink-0" />
                              <span className="truncate">{item.location}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePng(item)}
                          disabled={downloadingId === item.id}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:text-teal-900 hover:underline disabled:opacity-50"
                        >
                          <Download className="w-3 h-3" />
                          <span>
                            {downloadingId === item.id ? 'กำลังบันทึก...' : 'ดาวน์โหลด PNG'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Actual Printable A4 Sticker Sheet (3 columns, clean cut lines) */}
      <div className="print-only bg-white text-slate-900 p-2">
        <div className="mb-3 pb-2 border-b border-slate-300 flex items-center justify-between text-xs">
          <strong className="font-['Prompt']">
            ชุดสติกเกอร์ QR Code ครุภัณฑ์ทางการแพทย์ · ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
          </strong>
          <span className="font-mono tabular-nums">จำนวน {selectedEquipment.length} รายการ</span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {selectedEquipment.map((item) => (
            <div
              key={item.id}
              className="border border-dashed border-slate-400 rounded-md overflow-hidden break-inside-avoid bg-white"
            >
              <div className="bg-slate-900 text-white text-center py-1 px-2">
                <p className="text-[10px] font-bold font-['Prompt']">
                  ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
                </p>
              </div>
              <div className="p-2.5 flex flex-col items-center text-center">
                {qrMap[item.id] && (
                  <img
                    src={qrMap[item.id]}
                    alt={`QR ${item.code}`}
                    className="w-28 h-28 object-contain"
                  />
                )}
                <div className="w-full border-t border-slate-300 pt-1.5 mt-1 space-y-0.5">
                  <div className="font-mono tabular-nums text-xs font-bold text-slate-900">
                    {item.code}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-900 leading-tight line-clamp-2">
                    {item.name}
                  </div>
                  <div className="text-[9px] text-slate-700 truncate">
                    {item.location}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
