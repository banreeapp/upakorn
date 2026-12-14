import React, { useState, useMemo } from 'react';
import {
  MedicalEquipment,
  EquipmentCategory,
  EquipmentStatus,
  AppUser,
  MaintenanceLog,
} from '../types';
import {
  PlusCircle,
  Search,
  MapPin,
  CheckCircle2,
  Clock,
  Wrench,
  HeartHandshake,
  Edit2,
  Trash2,
  Package,
  QrCode,
  Printer,
  Camera,
  Gauge,
  AlertTriangle,
} from 'lucide-react';
import {
  addEquipment,
  updateEquipment,
  deleteEquipment,
  getEffectiveCalibrationStatus,
} from '../services/dbService';
import { formatThaiDate } from '../utils/pdpa';
import { EquipmentQRCodeModal } from './EquipmentQRCodeModal';
import { BatchQRPrintModal } from './BatchQRPrintModal';
import {
  EquipmentMaintenanceModal,
  CalibrationBadge,
} from './EquipmentMaintenanceModal';

interface EquipmentManagementProps {
  equipment: MedicalEquipment[];
  maintenanceLogs?: MaintenanceLog[];
  onBorrowItem: (equipId: string) => void;
  onOpenScanner: () => void;
  onQuickInspect: (equipment: MedicalEquipment) => void;
  currentUser: AppUser;
  locations?: string[];
}

export const EquipmentManagement: React.FC<EquipmentManagementProps> = ({
  equipment,
  maintenanceLogs = [],
  onBorrowItem,
  onOpenScanner,
  onQuickInspect,
  currentUser,
  locations: locationsProp,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedCalibrationFilter, setSelectedCalibrationFilter] = useState<string>('all');

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MedicalEquipment | null>(null);
  const [qrTargetItem, setQrTargetItem] = useState<MedicalEquipment | null>(null);
  const [maintTargetId, setMaintTargetId] = useState<string | null>(null);
  const [showBatchQRModal, setShowBatchQRModal] = useState(false);

  const maintTargetItem = useMemo(
    () => (maintTargetId ? equipment.find((e) => e.id === maintTargetId) || null : null),
    [maintTargetId, equipment]
  );

  const logCountByEquip = useMemo(() => {
    const map = new Map<string, number>();
    maintenanceLogs.forEach((log) => {
      map.set(log.equipmentId, (map.get(log.equipmentId) || 0) + 1);
    });
    return map;
  }, [maintenanceLogs]);

  const calibrationAlertCounts = useMemo(() => {
    let overdue = 0;
    let dueSoon = 0;
    equipment.forEach((item) => {
      const cal = getEffectiveCalibrationStatus(item);
      if (cal === 'overdue') overdue += 1;
      else if (cal === 'due_soon') dueSoon += 1;
    });
    return { overdue, dueSoon };
  }, [equipment]);

  const categories: EquipmentCategory[] = [
    'เตียงผู้ป่วย',
    'อุปกรณ์ออกซิเจน',
    'ที่นอนลมป้องกันแผลกดทับ',
    'รถเข็นผู้ป่วย (Wheelchair)',
    'เครื่องดูดเสมหะ',
    'อุปกรณ์ช่วยเดิน/พยุงตัว',
    'สุขภัณฑ์และเก้าอี้นั่งถ่าย',
    'อุปกรณ์อื่นๆ',
  ];

  const defaultLocations = [
    'คลังอุปกรณ์ รพ.ดอนพุด',
    'รพ.สต.บ้านรี',
    'รพ.สต.ดงตะงาว',
    'รพ.สต.บ้านหลวง',
    'รพ.สต.ไผ่หลิ่ว',
    'รพ.สต.บ้านหนองมน',
    'ศูนย์สุขภาพชุมชนดอนพุด',
  ];

  const locations = useMemo(() => {
    const base = locationsProp && locationsProp.length > 0 ? locationsProp : defaultLocations;
    const set = new Set(base);
    equipment.forEach((item) => {
      if (item.location) set.add(item.location);
    });
    return Array.from(set);
  }, [locationsProp, equipment]);

  const filteredEquipment = useMemo(() => {
    return equipment.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (selectedStatus !== 'all' && item.status !== selectedStatus) {
        return false;
      }
      if (selectedLocation !== 'all' && item.location !== selectedLocation) {
        return false;
      }
      if (selectedCalibrationFilter !== 'all') {
        const eff = getEffectiveCalibrationStatus(item);
        if (
          selectedCalibrationFilter === 'needs_attention' &&
          eff !== 'overdue' &&
          eff !== 'due_soon'
        ) {
          return false;
        }
        if (selectedCalibrationFilter === 'calibrated' && eff !== 'calibrated') {
          return false;
        }
        if (selectedCalibrationFilter === 'untracked' && eff !== 'untracked') {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          (item.serialNumber && item.serialNumber.toLowerCase().includes(q)) ||
          item.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    equipment,
    selectedCategory,
    selectedStatus,
    selectedLocation,
    selectedCalibrationFilter,
    searchQuery,
  ]);

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-base sm:text-xl font-bold text-slate-800 font-['Prompt']">
            ทะเบียนคลังอุปกรณ์การแพทย์ อ.ดอนพุด
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ครุภัณฑ์และอุปกรณ์เพื่อการฟื้นฟูสมรรถภาพผู้ป่วย รพ.ดอนพุด และ รพ.สต. ทุกแห่ง
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-2 text-xs font-semibold shadow-2xs transition whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-teal-700" />
            <span>สแกน QR</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBatchQRModal(true)}
            disabled={equipment.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 px-3.5 py-2 text-xs font-semibold shadow-2xs disabled:opacity-50 transition whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-teal-700" />
            <span>พิมพ์ชุด QR (A4)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition transform active:scale-95 whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>เพิ่มอุปกรณ์ใหม่</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Search */}
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="ค้นหารหัสครุภัณฑ์, ชื่ออุปกรณ์, S/N..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 pl-9 pr-4 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          {/* Category Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white text-slate-700"
            >
              <option value="all">ทุกหมวดหมู่อุปกรณ์</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="sm:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white text-slate-700"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="available">พร้อมให้ยืม (Available)</option>
              <option value="borrowed">กำลังถูกยืม (Borrowed)</option>
              <option value="reserved">จองแล้ว/รอส่งมอบ</option>
              <option value="maintenance">ซ่อมบำรุง (Maintenance)</option>
            </select>
          </div>

          {/* Location Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white text-slate-700"
            >
              <option value="all">ทุกสถานที่จัดเก็บใน อ.ดอนพุด</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Calibration & Maintenance Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 mr-1">
              <Gauge className="w-3.5 h-3.5 text-teal-700" />
              สถานะสอบเทียบ:
            </span>
            {[
              { id: 'all', label: 'ทั้งหมด' },
              {
                id: 'needs_attention',
                label: `ต้อง/ใกล้สอบเทียบ (${calibrationAlertCounts.overdue + calibrationAlertCounts.dueSoon})`,
              },
              { id: 'calibrated', label: 'สอบเทียบแล้ว' },
              { id: 'untracked', label: 'ยังไม่บันทึก' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedCalibrationFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                  selectedCalibrationFilter === opt.id
                    ? 'bg-teal-50 border-teal-300 text-teal-800 font-semibold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(calibrationAlertCounts.overdue > 0 || calibrationAlertCounts.dueSoon > 0) && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              เกินกำหนด {calibrationAlertCounts.overdue} · ใกล้ครบกำหนด {calibrationAlertCounts.dueSoon}
            </span>
          )}
        </div>
      </div>

      {/* Equipment Grid */}
      {filteredEquipment.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-700">ไม่พบอุปกรณ์ที่ตรงกับเงื่อนไข</h3>
          <p className="text-xs text-slate-400 mt-1">
            ลองปรับเปลี่ยนคำค้นหา หรือเพิ่มอุปกรณ์ใหม่เข้าสู่ระบบ
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEquipment.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-teal-300 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div className="space-y-3">
                {/* Header row: Code & Status */}
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                    {item.code}
                  </span>
                  <EquipmentStatusBadge status={item.status} />
                </div>

                {/* Name & Category */}
                <div>
                  <h3 className="font-bold text-slate-800 text-sm font-['Prompt'] line-clamp-2">
                    {item.name}
                  </h3>
                  <span className="text-[11px] text-teal-700 font-medium">
                    หมวด: {item.category}
                  </span>
                </div>

                {/* Condition & S/N */}
                <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1">
                  <div>
                    <span className="text-slate-400">สภาพ: </span>
                    <span className="font-medium text-slate-700">{item.condition}</span>
                  </div>
                  {item.serialNumber && (
                    <div className="font-mono text-[11px] text-slate-500">
                      S/N: {item.serialNumber}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1 text-[11px] text-slate-600 min-w-0">
                      <MapPin className="w-3 h-3 text-teal-600 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                    {typeof item.unitValue === 'number' && item.unitValue > 0 && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-800 shrink-0">
                        ฿{item.unitValue.toLocaleString('th-TH')}
                      </span>
                    )}
                  </div>
                </div>

                {item.notes && (
                  <p className="text-[11px] text-slate-500 italic">
                    หมายเหตุ: {item.notes}
                  </p>
                )}

                {/* Calibration & Maintenance Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <CalibrationBadge status={getEffectiveCalibrationStatus(item)} />
                  <div className="text-slate-500 font-mono tabular-nums">
                    {item.nextCalibrationDate &&
                    getEffectiveCalibrationStatus(item) !== 'not_required'
                      ? `ครบสอบเทียบ ${formatThaiDate(item.nextCalibrationDate)}`
                      : `ประวัติบำรุง ${logCountByEquip.get(item.id) || 0} ครั้ง`}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMaintTargetId(item.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-semibold transition whitespace-nowrap"
                    title="ประวัติการบำรุงรักษาและสอบเทียบ (Calibration)"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>
                      ซ่อมบำรุง
                      {(logCountByEquip.get(item.id) || 0) > 0
                        ? ` (${logCountByEquip.get(item.id)})`
                        : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrTargetItem(item)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[11px] font-semibold transition whitespace-nowrap"
                    title="สร้างและดาวน์โหลด QR Code อุปกรณ์นี้"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(item)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                    title="แก้ไขข้อมูล"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`ยืนยันการลบอุปกรณ์ ${item.code} (${item.name}) หรือไม่?`)) {
                        deleteEquipment(item.id, item.code, currentUser.name);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="ลบอุปกรณ์"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {item.status === 'available' ? (
                  <button
                    type="button"
                    onClick={() => onBorrowItem(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3 py-1.5 shadow-xs transition whitespace-nowrap"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    <span>ขอยืมชิ้นนี้</span>
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400">
                    {item.status === 'borrowed'
                      ? 'อยู่ระหว่างถูกยืม'
                      : item.status === 'maintenance'
                      ? 'กำลังซ่อมบำรุง'
                      : 'ถูกจองแล้ว'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Equipment Modal */}
      {showAddModal && (
        <EquipmentFormModal
          title="ลงทะเบียนอุปกรณ์การแพทย์ใหม่"
          onClose={() => setShowAddModal(false)}
          onSubmit={async (data) => {
            await addEquipment(data, currentUser.name);
            setShowAddModal(false);
          }}
          categories={categories}
          locations={locations}
        />
      )}

      {/* Edit Equipment Modal */}
      {editingItem && (
        <EquipmentFormModal
          title={`แก้ไขข้อมูลอุปกรณ์: ${editingItem.code}`}
          initialData={editingItem}
          onClose={() => setEditingItem(null)}
          onSubmit={async (data) => {
            await updateEquipment(editingItem.id, data, currentUser.name);
            setEditingItem(null);
          }}
          categories={categories}
          locations={locations}
        />
      )}

      {/* Individual QR Code Modal */}
      {qrTargetItem && (
        <EquipmentQRCodeModal
          equipment={qrTargetItem}
          onClose={() => setQrTargetItem(null)}
          onOpenQuickAction={(item) => {
            setQrTargetItem(null);
            onQuickInspect(item);
          }}
        />
      )}

      {/* Batch A4 QR Print Modal */}
      {showBatchQRModal && (
        <BatchQRPrintModal
          equipment={equipment}
          locations={locations}
          onClose={() => setShowBatchQRModal(false)}
        />
      )}

      {/* Maintenance & Calibration Log Modal */}
      {maintTargetItem && (
        <EquipmentMaintenanceModal
          equipment={maintTargetItem}
          logs={maintenanceLogs}
          currentUser={currentUser}
          onClose={() => setMaintTargetId(null)}
        />
      )}
    </div>
  );
};

export const EquipmentStatusBadge: React.FC<{ status: EquipmentStatus }> = ({ status }) => {
  switch (status) {
    case 'available':
      return (
        <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          พร้อมให้ยืม
        </span>
      );
    case 'borrowed':
      return (
        <span className="inline-flex items-center gap-1 bg-teal-100 text-teal-800 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-teal-200">
          <HeartHandshake className="w-3 h-3 text-teal-600" />
          กำลังถูกยืม
        </span>
      );
    case 'reserved':
      return (
        <span className="inline-flex items-center gap-1 bg-sky-100 text-sky-800 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-sky-200">
          <Clock className="w-3 h-3 text-sky-600" />
          รอส่งมอบ
        </span>
      );
    case 'maintenance':
      return (
        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-amber-200">
          <Wrench className="w-3 h-3 text-amber-600" />
          ซ่อมบำรุง
        </span>
      );
    default:
      return null;
  }
};

interface EquipmentFormModalProps {
  title: string;
  initialData?: MedicalEquipment;
  onClose: () => void;
  onSubmit: (data: Omit<MedicalEquipment, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  categories: EquipmentCategory[];
  locations: string[];
}

const EquipmentFormModal: React.FC<EquipmentFormModalProps> = ({
  title,
  initialData,
  onClose,
  onSubmit,
  categories,
  locations,
}) => {
  const [code, setCode] = useState(initialData?.code || 'DP-BED-004');
  const [name, setName] = useState(initialData?.name || '');
  const [category, setCategory] = useState<EquipmentCategory>(
    initialData?.category || 'เตียงผู้ป่วย'
  );
  const [status, setStatus] = useState<EquipmentStatus>(
    initialData?.status || 'available'
  );
  const [serialNumber, setSerialNumber] = useState(initialData?.serialNumber || '');
  const [unitValue, setUnitValue] = useState<string>(
    initialData?.unitValue !== undefined ? String(initialData.unitValue) : ''
  );
  const [condition, setCondition] = useState(initialData?.condition || 'สมบูรณ์พร้อมใช้ ผ่านการฆ่าเชื้อ');
  const [location, setLocation] = useState(
    initialData?.location || locations[0] || 'คลังอุปกรณ์ รพ.ดอนพุด'
  );
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      return;
    }
    setIsLoading(true);
    try {
      const parsedValue = Number(unitValue);
      await onSubmit({
        code: code.trim(),
        name: name.trim(),
        category,
        status,
        serialNumber: serialNumber.trim(),
        unitValue: Number.isFinite(parsedValue) && parsedValue >= 0 ? parsedValue : 0,
        condition: condition.trim(),
        location: location.trim(),
        notes: notes.trim(),
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
          <h3 className="text-base font-bold text-slate-800 font-['Prompt']">{title}</h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-700 block mb-1">
                รหัสครุภัณฑ์ (Asset Code): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="เช่น DP-BED-004"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase focus:border-teal-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="font-medium text-slate-700 block mb-1">สถานะปัจจุบัน:</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EquipmentStatus)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white"
              >
                <option value="available">พร้อมให้ยืม (Available)</option>
                <option value="borrowed">กำลังถูกยืม (Borrowed)</option>
                <option value="reserved">จองแล้ว/รอส่งมอบ</option>
                <option value="maintenance">ซ่อมบำรุง/ตรวจสอบ</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-medium text-slate-700 block mb-1">
              ชื่ออุปกรณ์ / รุ่น: <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น เตียงผู้ป่วยไฟฟ้า 3 ฟังก์ชัน พร้อมรีโมท"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-700 block mb-1">หมวดหมู่อุปกรณ์:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-medium text-slate-700 block mb-1">
                หมายเลขซีเรียล (S/N):
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="เช่น SN-2024-889"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-teal-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-700 block mb-1">สถานที่จัดเก็บ:</label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden bg-white"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-medium text-slate-700 block mb-1">สภาพอุปกรณ์:</label>
              <input
                type="text"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="เช่น ผ่านการฆ่าเชื้อ, สภาพดีมาก"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-medium text-slate-700 block mb-1">
              มูลค่าครุภัณฑ์โดยประมาณ (บาท):
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={unitValue}
              onChange={(e) => setUnitValue(e.target.value)}
              placeholder="เช่น 14500 (ใช้คำนวณรายงานสรุปมูลค่าประจำเดือน)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="font-medium text-slate-700 block mb-1">
              หมายเหตุ / รายละเอียดอุปกรณ์เพิ่มเติม:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="อุปกรณ์เสริม, ข้อควรระวัง..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-500 focus:outline-hidden"
            />
          </div>

          <div className="mt-5 flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-100"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-xs disabled:opacity-50"
            >
              {isLoading ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
