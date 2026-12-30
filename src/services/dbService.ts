import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  deleteField,
} from 'firebase/firestore';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import {
  MedicalEquipment,
  LoanRecord,
  AuditLog,
  AdminRecord,
  SystemSettings,
  MaintenanceLog,
  CalibrationStatus,
  ReminderLog,
  ReminderChannel,
  ReminderType,
} from '../types';

export const SUPER_ADMIN_UID = 'qhn0gWsCoAoQkCjfTGEA';

const EQUIPMENT_COL = 'equipment';
const LOANS_COL = 'loans';
const LOGS_COL = 'auditLogs';
const ADMINS_COL = 'admins';
const SETTINGS_COL = 'systemSettings';
const MAINTENANCE_LOGS_COL = 'maintenanceLogs';
const REMINDER_LOGS_COL = 'reminderLogs';
const MAIN_SETTINGS_ID = 'main';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  id: MAIN_SETTINGS_ID,
  appName: 'ระบบยืมคืนอุปกรณ์ อ.ดอนพุด',
  appSubtitle: 'บริหารจัดการการยืม การอนุมัติ การส่งมอบ และการรับคืนอุปกรณ์การแพทย์',
  organizationName: 'เครือข่ายบริการสุขภาพอำเภอดอนพุด จังหวัดสระบุรี',
  serviceNetworkLabel:
    'อ.ดอนพุด จ.สระบุรี (รพ.ดอนพุด • รพ.สต.บ้านรี • รพ.สต.ดงตะงาว • รพ.สต.บ้านหลวง • รพ.สต.ไผ่หลิ่ว • รพ.สต.บ้านหนองมน)',
  welcomeDescription:
    'เพื่อการดูแลผู้ป่วยติดเตียง ผู้สูงอายุ และผู้ป่วยระยะฟื้นฟูในชุมชน ทั้ง ๔ ตำบล (ดอนพุด, ดงตะงาว, บ้านหลวง, ไผ่หลิ่ว) ยืมง่าย รวดเร็ว ปลอดภัย และเป็นธรรมตามเกณฑ์ความจำเป็นทางการแพทย์',
  contactPhone: '036-395-xxx',
  defaultLoanDays: 90,
  locations: [
    'คลังอุปกรณ์ รพ.ดอนพุด',
    'รพ.สต.บ้านรี',
    'รพ.สต.ดงตะงาว',
    'รพ.สต.บ้านหลวง',
    'รพ.สต.ไผ่หลิ่ว',
    'รพ.สต.บ้านหนองมน',
    'ศูนย์สุขภาพชุมชนดอนพุด',
  ],
  updatedAt: new Date().toISOString(),
};

// Initial sample equipment for Don Phut District
export const DEFAULT_EQUIPMENT: Omit<MedicalEquipment, 'id'>[] = [
  {
    code: 'DP-BED-001',
    name: 'เตียงผู้ป่วย 3 ไกร์ มือหมุน พร้อมเบาะลม',
    category: 'เตียงผู้ป่วย',
    status: 'available',
    serialNumber: 'SN-BED-2024-001',
    unitValue: 14500,
    condition: 'สมบูรณ์พร้อมใช้ ผ่านการฆ่าเชื้อ',
    location: 'คลังอุปกรณ์ รพ.ดอนพุด',
    notes: 'แถมเสาน้ำเกลือ ราวกั้นเตียงอลูมิเนียม',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-BED-002',
    name: 'เตียงผู้ป่วยไฟฟ้า 3 ฟังก์ชัน พร้อมรีโมท',
    category: 'เตียงผู้ป่วย',
    status: 'available',
    serialNumber: 'SN-BED-2024-002',
    unitValue: 28500,
    condition: 'สภาพดี ตรวจเช็คระบบไฟฟ้าแล้ว',
    location: 'รพ.สต.บ้านรี',
    notes: 'สำหรับผู้ป่วยติดเตียงที่ต้องปรับระดับศีรษะบ่อย',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-BED-003',
    name: 'เตียงผู้ป่วย 2 ไกร์ มือหมุน',
    category: 'เตียงผู้ป่วย',
    status: 'available',
    serialNumber: 'SN-BED-2023-014',
    unitValue: 9500,
    condition: 'สภาพดี พร้อมใช้งาน',
    location: 'รพ.สต.บ้านหลวง',
    notes: 'ปรับระดับหัวและท้ายเตียงได้',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-O2-001',
    name: 'เครื่องผลิตออกซิเจน 5 ลิตร/นาที',
    category: 'อุปกรณ์ออกซิเจน',
    status: 'available',
    serialNumber: 'SN-O2-5L-8821',
    unitValue: 18500,
    condition: 'ความเข้มข้นออกซิเจน 93% เปลี่ยนไส้กรองแล้ว',
    location: 'คลังอุปกรณ์ รพ.ดอนพุด',
    notes: 'มีกระบอกทำความชื้นและสาย Cannula ใหม่',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-O2-002',
    name: 'ถังออกซิเจนขนาด 1.5 คิว พร้อมเกจ์และรถเข็น',
    category: 'อุปกรณ์ออกซิเจน',
    status: 'available',
    serialNumber: 'SN-CYL-15-09',
    unitValue: 4800,
    condition: 'แก๊สเต็มถัง ตรวจสภาพวาล์วเรียบร้อย',
    location: 'รพ.สต.ดงตะงาว',
    notes: 'สำหรับใช้สำรองกรณีฉุกเฉินหรือเดินทาง',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-AIR-001',
    name: 'ที่นอนลมป้องกันแผลกดทับ แบบลอน (Alternating Ripple)',
    category: 'ที่นอนลมป้องกันแผลกดทับ',
    status: 'available',
    serialNumber: 'SN-AIR-RPL-302',
    unitValue: 4500,
    condition: 'มอเตอร์ทำงานเงียบ มีลอนสำรอง',
    location: 'รพ.สต.ไผ่หลิ่ว',
    notes: 'เหมาะสำหรับผู้ป่วยติดเตียงเสี่ยงแผลกดทับ',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-AIR-002',
    name: 'ที่นอนลมแบบรังผึ้ง (Bubble Mattress)',
    category: 'ที่นอนลมป้องกันแผลกดทับ',
    status: 'available',
    serialNumber: 'SN-AIR-BBL-118',
    unitValue: 2200,
    condition: 'ทำความสะอาดฆ่าเชื้อเรียบร้อย',
    location: 'คลังอุปกรณ์ รพ.ดอนพุด',
    notes: 'สำหรับผู้ป่วยเริ่มมีอาการแผลกดทับระดับ 1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-WC-001',
    name: 'รถเข็นนั่งมาตรฐาน พับได้ (Wheelchair ชุบโครเมียม)',
    category: 'รถเข็นผู้ป่วย (Wheelchair)',
    status: 'available',
    serialNumber: 'SN-WC-ST-05',
    unitValue: 3800,
    condition: 'เบรกแน่น ยางตันสภาพดี',
    location: 'รพ.สต.บ้านหลวง',
    notes: 'เบาะหนังเทียมทำความสะอาดง่าย',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-WC-002',
    name: 'รถเข็นปรับนอนได้ พร้อมที่รองศีรษะ (Reclining Wheelchair)',
    category: 'รถเข็นผู้ป่วย (Wheelchair)',
    status: 'available',
    serialNumber: 'SN-WC-RC-02',
    unitValue: 6900,
    condition: 'ปรับเอนได้ราบเรียบ สภาพยอดเยี่ยม',
    location: 'คลังอุปกรณ์ รพ.ดอนพุด',
    notes: 'เหมาะสำหรับผู้ป่วยอัมพาตครึ่งซีก/กล้ามเนื้ออ่อนแรง',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-SUC-001',
    name: 'เครื่องดูดเสมหะแบบพกพา (Suction Machine)',
    category: 'เครื่องดูดเสมหะ',
    status: 'available',
    serialNumber: 'SN-SUC-7A-04',
    unitValue: 4200,
    condition: 'แรงดูดได้มาตรฐาน เปลี่ยนตัวกรองแบคทีเรียแล้ว',
    location: 'รพ.สต.บ้านรี',
    notes: 'พร้อมโถเก็บเสมหะและสายต่อ',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-WALK-001',
    name: 'วอล์กเกอร์ช่วยเดิน 4 ขา อลูมิเนียมพับได้',
    category: 'อุปกรณ์ช่วยเดิน/พยุงตัว',
    status: 'available',
    serialNumber: 'SN-WLK-019',
    unitValue: 950,
    condition: 'จุกยางกันลื่นเปลี่ยนใหม่ แข็งแรง',
    location: 'รพ.สต.ไผ่หลิ่ว',
    notes: 'น้ำหนักเบา ปรับความสูงได้ 8 ระดับ',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    code: 'DP-COMM-001',
    name: 'เก้าอี้นั่งถ่าย มีล้อ ล็อคได้ พร้อมถังรอง',
    category: 'สุขภัณฑ์และเก้าอี้นั่งถ่าย',
    status: 'available',
    serialNumber: 'SN-COM-011',
    unitValue: 2400,
    condition: 'โครงสแตนเลสกันสนิม สะอาดพร้อมใช้',
    location: 'รพ.สต.ดงตะงาว',
    notes: 'สามารถเข็นครอบโถส้วมชักโครกได้',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// Helper to seed initial equipment and super admin if empty
export async function seedInitialEquipmentIfEmpty(): Promise<void> {
  try {
    // 1. Seed equipment if empty
    const snap = await getDocs(collection(db, EQUIPMENT_COL));
    if (snap.empty) {
      console.log('Seeding initial equipment for Don Phut District...');
      for (const item of DEFAULT_EQUIPMENT) {
        const docRef = doc(collection(db, EQUIPMENT_COL));
        await setDoc(docRef, { ...item, id: docRef.id });
      }
      // Add initial audit log
      const logRef = doc(collection(db, LOGS_COL));
      await setDoc(logRef, {
        id: logRef.id,
        action: 'ติดตั้งระบบและนำเข้าอุปกรณ์เริ่มต้น',
        details: 'เริ่มต้นระบบทะเบียนครุภัณฑ์การแพทย์ อ.ดอนพุด 12 รายการ',
        actorName: 'ระบบส่วนกลาง อ.ดอนพุด',
        timestamp: new Date().toISOString(),
      });
    }

    // 2. Ensure Super Administrator document exists for UID qhn0gWsCoAoQkCjfTGEA
    try {
      const adminDocRef = doc(db, ADMINS_COL, SUPER_ADMIN_UID);
      const adminSnap = await getDoc(adminDocRef);
      if (!adminSnap.exists()) {
        await setDoc(adminDocRef, {
          uid: SUPER_ADMIN_UID,
          name: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
          role: 'super_admin',
          assignedAt: new Date().toISOString(),
        });
        console.log(`Configured Super Admin document for UID: ${SUPER_ADMIN_UID}`);
      }
    } catch (e) {
      console.warn('Note on admin doc setup:', e);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, EQUIPMENT_COL);
  }
}

// Subscribe to real-time admins list
export function subscribeToAdmins(callback: (admins: AdminRecord[]) => void) {
  const q = query(collection(db, ADMINS_COL));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AdminRecord[] = snapshot.docs.map((d) => ({
        uid: d.id,
        ...(d.data() as Omit<AdminRecord, 'uid'>),
      }));
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, ADMINS_COL);
    }
  );
}

// Add an administrator
export async function addAdminUser(uid: string, name: string, actorName: string) {
  try {
    const adminRef = doc(db, ADMINS_COL, uid.trim());
    const now = new Date().toISOString();
    await setDoc(adminRef, {
      uid: uid.trim(),
      name: name.trim(),
      role: 'admin',
      assignedAt: now,
    });
    await addAuditLog(
      'เพิ่มผู้ดูแลระบบ',
      `แต่งตั้ง UID: ${uid} (${name}) เป็นผู้ดูแลระบบ`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ADMINS_COL}/${uid}`);
  }
}

// Update an administrator display info
export async function updateAdminUser(
  uid: string,
  updates: { name: string },
  actorName: string
) {
  try {
    const adminRef = doc(db, ADMINS_COL, uid);
    await updateDoc(adminRef, {
      name: updates.name.trim().slice(0, 100),
    });
    await addAuditLog(
      'แก้ไขข้อมูลผู้ดูแลระบบ',
      `อัปเดตชื่อผู้ดูแลระบบ UID: ${uid} เป็น "${updates.name.trim()}"`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${ADMINS_COL}/${uid}`);
  }
}

// Remove an administrator
export async function removeAdminUser(uid: string, actorName: string) {
  if (uid === SUPER_ADMIN_UID) {
    throw new Error('ไม่สามารถลบ Super Admin สูงสุดของระบบได้');
  }
  try {
    const adminRef = doc(db, ADMINS_COL, uid);
    await deleteDoc(adminRef);
    await addAuditLog('ถอนสิทธิ์ผู้ดูแลระบบ', `ยกเลิกสิทธิ์ UID: ${uid}`, actorName);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ADMINS_COL}/${uid}`);
  }
}

// Subscribe to system settings
export function subscribeToSystemSettings(callback: (settings: SystemSettings) => void) {
  const settingsRef = doc(db, SETTINGS_COL, MAIN_SETTINGS_ID);
  return onSnapshot(
    settingsRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as Partial<SystemSettings>;
        callback({
          ...DEFAULT_SYSTEM_SETTINGS,
          ...data,
          id: MAIN_SETTINGS_ID,
          locations:
            Array.isArray(data.locations) && data.locations.length > 0
              ? data.locations
              : DEFAULT_SYSTEM_SETTINGS.locations,
        });
      } else {
        callback(DEFAULT_SYSTEM_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `${SETTINGS_COL}/${MAIN_SETTINGS_ID}`);
    }
  );
}

// Update system settings (for Administrators)
export async function updateSystemSettings(
  updates: Partial<SystemSettings>,
  actorName: string
) {
  try {
    const now = new Date().toISOString();
    const cleanedLocations = (updates.locations || DEFAULT_SYSTEM_SETTINGS.locations)
      .map((loc) => loc.trim())
      .filter((loc) => loc.length > 0)
      .slice(0, 30);

    const safeDays = Math.min(3650, Math.max(1, Number(updates.defaultLoanDays) || 90));

    const payload: SystemSettings = {
      id: MAIN_SETTINGS_ID,
      appName: (updates.appName ?? DEFAULT_SYSTEM_SETTINGS.appName).trim().slice(0, 150) || DEFAULT_SYSTEM_SETTINGS.appName,
      appSubtitle: (updates.appSubtitle ?? DEFAULT_SYSTEM_SETTINGS.appSubtitle).trim().slice(0, 250),
      organizationName:
        (updates.organizationName ?? DEFAULT_SYSTEM_SETTINGS.organizationName).trim().slice(0, 200) ||
        DEFAULT_SYSTEM_SETTINGS.organizationName,
      serviceNetworkLabel: (updates.serviceNetworkLabel ?? DEFAULT_SYSTEM_SETTINGS.serviceNetworkLabel)
        .trim()
        .slice(0, 300),
      welcomeDescription: (updates.welcomeDescription ?? DEFAULT_SYSTEM_SETTINGS.welcomeDescription)
        .trim()
        .slice(0, 600),
      contactPhone: (updates.contactPhone ?? DEFAULT_SYSTEM_SETTINGS.contactPhone).trim().slice(0, 60),
      defaultLoanDays: safeDays,
      locations:
        cleanedLocations.length > 0 ? cleanedLocations : DEFAULT_SYSTEM_SETTINGS.locations,
      updatedAt: now,
      updatedBy: actorName.trim().slice(0, 120),
    };

    const settingsRef = doc(db, SETTINGS_COL, MAIN_SETTINGS_ID);
    await setDoc(settingsRef, payload, { merge: true });

    await addAuditLog(
      'แก้ไขข้อมูลตั้งค่าระบบ',
      `อัปเดตข้อมูลระบบ "${payload.appName}" (หน่วยบริการ ${payload.locations.length} แห่ง, เวลายืม ${payload.defaultLoanDays} วัน)`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SETTINGS_COL}/${MAIN_SETTINGS_ID}`);
  }
}

// Google Auth sign in
export async function loginWithGoogle() {
  const provider = new GoogleAuthProvider();
  return await signInWithPopup(auth, provider);
}

// Sign out
export async function logoutUser() {
  return await signOut(auth);
}

// Subscribe to real-time equipment list
export function subscribeToEquipment(callback: (items: MedicalEquipment[]) => void) {
  const q = query(collection(db, EQUIPMENT_COL), orderBy('code', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MedicalEquipment[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<MedicalEquipment, 'id'>),
      }));
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, EQUIPMENT_COL);
    }
  );
}

// Subscribe to real-time loans list
export function subscribeToLoans(callback: (loans: LoanRecord[]) => void) {
  const q = query(collection(db, LOANS_COL), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: LoanRecord[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<LoanRecord, 'id'>),
      }));
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, LOANS_COL);
    }
  );
}

// Subscribe to audit logs
export function subscribeToAuditLogs(callback: (logs: AuditLog[]) => void) {
  const q = query(collection(db, LOGS_COL), orderBy('timestamp', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AuditLog[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<AuditLog, 'id'>),
      }));
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, LOGS_COL);
    }
  );
}

// Add an audit log entry
export async function addAuditLog(
  action: string,
  details: string,
  actorName: string,
  loanId?: string
) {
  try {
    const logRef = doc(collection(db, LOGS_COL));
    const logData: AuditLog = {
      id: logRef.id,
      action,
      details,
      actorName,
      loanId: loanId || '',
      timestamp: new Date().toISOString(),
    };
    await setDoc(logRef, logData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, LOGS_COL);
  }
}

// Add equipment
export async function addEquipment(
  data: Omit<MedicalEquipment, 'id' | 'createdAt' | 'updatedAt'>,
  actorName: string
) {
  try {
    const docRef = doc(collection(db, EQUIPMENT_COL));
    const now = new Date().toISOString();
    const item: MedicalEquipment = {
      ...data,
      id: docRef.id,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(docRef, item);
    await addAuditLog('เพิ่มอุปกรณ์ใหม่', `รหัส ${item.code} (${item.name}) สถานที่: ${item.location}`, actorName);
    return item;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, EQUIPMENT_COL);
  }
}

// Update equipment
export async function updateEquipment(
  id: string,
  updates: Partial<MedicalEquipment>,
  actorName: string
) {
  try {
    const docRef = doc(db, EQUIPMENT_COL, id);
    const now = new Date().toISOString();
    await updateDoc(docRef, { ...updates, updatedAt: now });
    await addAuditLog('แก้ไขข้อมูลอุปกรณ์', `อุปกรณ์ ID: ${id} อัปเดตข้อมูล`, actorName);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EQUIPMENT_COL}/${id}`);
  }
}

// Delete equipment
export async function deleteEquipment(id: string, code: string, actorName: string) {
  try {
    const docRef = doc(db, EQUIPMENT_COL, id);
    await deleteDoc(docRef);
    await addAuditLog('ลบอุปกรณ์ออกจากระบบ', `รหัสอุปกรณ์ ${code} ถูกลบ`, actorName);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${EQUIPMENT_COL}/${id}`);
  }
}

// Generate human-friendly Request Number e.g. DP-202611-001
export function generateRequestNumber(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(100 + Math.random() * 900);
  return `DP-${year}${month}-${random}`;
}

// Create new loan request
export async function createLoanRequest(
  data: Omit<LoanRecord, 'id' | 'requestNo' | 'status' | 'createdAt' | 'updatedAt'>,
  actorName: string
): Promise<LoanRecord | undefined> {
  try {
    const docRef = doc(collection(db, LOANS_COL));
    const now = new Date().toISOString();
    const requestNo = generateRequestNumber();

    const newLoan: LoanRecord = {
      ...data,
      id: docRef.id,
      requestNo,
      status: 'pending_approval',
      createdAt: now,
      updatedAt: now,
    };

    if (typeof newLoan.patientLat !== 'number' || Number.isNaN(newLoan.patientLat)) {
      delete newLoan.patientLat;
    }
    if (typeof newLoan.patientLng !== 'number' || Number.isNaN(newLoan.patientLng)) {
      delete newLoan.patientLng;
    }
    if (!newLoan.locationPinnedAt) {
      delete newLoan.locationPinnedAt;
    }
    if (!newLoan.caregiverLineId || !newLoan.caregiverLineId.trim()) {
      delete newLoan.caregiverLineId;
    } else {
      newLoan.caregiverLineId = newLoan.caregiverLineId.trim().slice(0, 100);
    }

    await setDoc(docRef, newLoan);

    // Update equipment status to reserved pending approval/handover
    const equipRef = doc(db, EQUIPMENT_COL, data.equipmentId);
    await updateDoc(equipRef, { status: 'reserved', updatedAt: now });

    await addAuditLog(
      'ยื่นคำขอยืมอุปกรณ์',
      `ใบคำขอเลขที่ ${requestNo} ยืม ${data.equipmentName} ให้ผู้ป่วย ${data.patientName} (ต.${data.subdistrict})`,
      actorName,
      docRef.id
    );

    return newLoan;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, LOANS_COL);
  }
}

// Step 2: Approve Loan
export async function approveLoan(
  loanId: string,
  equipmentId: string,
  approvedBy: string,
  approvalNotes: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loanId);
    await updateDoc(loanRef, {
      status: 'approved',
      approvedBy,
      approvalDate: now,
      approvalNotes,
      updatedAt: now,
    });

    const equipRef = doc(db, EQUIPMENT_COL, equipmentId);
    await updateDoc(equipRef, { status: 'reserved', updatedAt: now });

    await addAuditLog(
      'อนุมัติคำขอยืมอุปกรณ์',
      `อนุมัติโดย ${approvedBy} หมายเหตุ: ${approvalNotes || 'ผ่านเกณฑ์ความจำเป็น'}`,
      approvedBy,
      loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Reject Loan
export async function rejectLoan(
  loanId: string,
  equipmentId: string,
  rejectedBy: string,
  rejectionReason: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loanId);
    await updateDoc(loanRef, {
      status: 'rejected',
      rejectionReason,
      updatedAt: now,
    });

    // Release equipment back to available
    const equipRef = doc(db, EQUIPMENT_COL, equipmentId);
    await updateDoc(equipRef, { status: 'available', updatedAt: now });

    await addAuditLog(
      'ปฏิเสธคำขอยืมอุปกรณ์',
      `ผู้ดำเนินการ ${rejectedBy} เหตุผล: ${rejectionReason}`,
      rejectedBy,
      loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Step 3: Deliver Equipment (ส่งมอบอุปกรณ์)
export async function deliverEquipment(
  loanId: string,
  equipmentId: string,
  deliveredBy: string,
  receivedBy: string,
  deliveryConditionNotes: string,
  signatureDataUrl?: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loanId);
    await updateDoc(loanRef, {
      status: 'delivered',
      deliveredBy,
      deliveryDate: now,
      receivedBy,
      deliveryConditionNotes,
      signatureDataUrl: signatureDataUrl || '',
      updatedAt: now,
    });

    // Mark equipment as borrowed
    const equipRef = doc(db, EQUIPMENT_COL, equipmentId);
    await updateDoc(equipRef, { status: 'borrowed', updatedAt: now });

    await addAuditLog(
      'ส่งมอบอุปกรณ์เรียบร้อย',
      `ผู้ส่งมอบ: ${deliveredBy}, ผู้รับมอบ: ${receivedBy}`,
      deliveredBy,
      loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Step 4: Return Equipment (รับคืนอุปกรณ์)
export async function returnEquipment(
  loanId: string,
  equipmentId: string,
  returnedBy: string,
  receivedReturnBy: string,
  returnCondition: 'สมบูรณ์ดี' | 'ต้องทำความสะอาด/ฆ่าเชื้อ' | 'ชำรุดเสียหาย',
  returnNotes: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loanId);
    await updateDoc(loanRef, {
      status: 'returned',
      returnedBy,
      returnDate: now,
      receivedReturnBy,
      returnCondition,
      returnNotes,
      updatedAt: now,
    });

    // Determine equipment status based on return condition
    const newEquipStatus =
      returnCondition === 'ชำรุดเสียหาย' ? 'maintenance' : 'available';

    const equipRef = doc(db, EQUIPMENT_COL, equipmentId);
    await updateDoc(equipRef, {
      status: newEquipStatus,
      condition: `รับคืนสภาพ: ${returnCondition} (${returnNotes || 'ผ่านการตรวจรับ'})`,
      updatedAt: now,
    });

    await addAuditLog(
      'รับคืนอุปกรณ์เรียบร้อย',
      `รับคืนโดย: ${receivedReturnBy}, ผู้ส่งคืน: ${returnedBy}, สภาพ: ${returnCondition}`,
      receivedReturnBy,
      loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Admin: Edit any loan record details and keep equipment status in sync
export async function updateLoanRecord(
  loanId: string,
  previousLoan: LoanRecord,
  updates: Partial<LoanRecord>,
  actorName: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loanId);
    const nextStatus = updates.status ?? previousLoan.status;

    const updatePayload: Record<string, unknown> = {
      ...updates,
      updatedAt: now,
    };

    if ('patientLat' in updates && (updates.patientLat === undefined || Number.isNaN(updates.patientLat))) {
      updatePayload.patientLat = deleteField();
    }
    if ('patientLng' in updates && (updates.patientLng === undefined || Number.isNaN(updates.patientLng))) {
      updatePayload.patientLng = deleteField();
    }
    if ('locationPinnedAt' in updates && !updates.locationPinnedAt) {
      updatePayload.locationPinnedAt = deleteField();
    }
    if ('caregiverLineId' in updates) {
      if (!updates.caregiverLineId || !updates.caregiverLineId.trim()) {
        updatePayload.caregiverLineId = deleteField();
      } else {
        updatePayload.caregiverLineId = updates.caregiverLineId.trim().slice(0, 100);
      }
    }

    await updateDoc(loanRef, updatePayload);

    if (updates.status && updates.status !== previousLoan.status) {
      const equipRef = doc(db, EQUIPMENT_COL, previousLoan.equipmentId);
      let nextEquipStatus: MedicalEquipment['status'] | null = null;
      if (nextStatus === 'pending_approval' || nextStatus === 'approved') {
        nextEquipStatus = 'reserved';
      } else if (nextStatus === 'delivered') {
        nextEquipStatus = 'borrowed';
      } else if (nextStatus === 'returned' || nextStatus === 'rejected') {
        nextEquipStatus = 'available';
      }
      if (nextEquipStatus) {
        await updateDoc(equipRef, { status: nextEquipStatus, updatedAt: now });
      }
    }

    await addAuditLog(
      'ผู้ดูแลระบบแก้ไขข้อมูลคำขอ',
      `แก้ไขรายการ ${previousLoan.requestNo} (${updates.patientName || previousLoan.patientName})`,
      actorName,
      loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Update or clear patient/borrower GPS coordinates on an existing loan
export async function updateLoanCoordinates(
  loan: LoanRecord,
  coords: { lat: number; lng: number } | null,
  actorName: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loan.id);
    if (coords) {
      await updateDoc(loanRef, {
        patientLat: Number(coords.lat.toFixed(6)),
        patientLng: Number(coords.lng.toFixed(6)),
        locationPinnedAt: now,
        updatedAt: now,
      });
      await addAuditLog(
        'ปักหมุดพิกัดบ้านผู้ป่วย',
        `คำขอ ${loan.requestNo} (${loan.patientName}): ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
        actorName,
        loan.id
      );
    } else {
      await updateDoc(loanRef, {
        patientLat: deleteField(),
        patientLng: deleteField(),
        locationPinnedAt: deleteField(),
        updatedAt: now,
      });
      await addAuditLog(
        'ลบพิกัดบ้านผู้ป่วย',
        `คำขอ ${loan.requestNo} (${loan.patientName}): ล้างพิกัด GPS`,
        actorName,
        loan.id
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loan.id}`);
  }
}

// Admin: Delete a loan record and restore equipment status if active/reserved
export async function deleteLoanRecord(
  loan: LoanRecord,
  actorName: string
) {
  try {
    const now = new Date().toISOString();
    const loanRef = doc(db, LOANS_COL, loan.id);
    await deleteDoc(loanRef);

    if (
      loan.status === 'pending_approval' ||
      loan.status === 'approved' ||
      loan.status === 'delivered'
    ) {
      const equipRef = doc(db, EQUIPMENT_COL, loan.equipmentId);
      try {
        await updateDoc(equipRef, { status: 'available', updatedAt: now });
      } catch {
        // Ignore if linked equipment was already deleted
      }
    }

    await addAuditLog(
      'ผู้ดูแลระบบลบรายการยืม-คืน',
      `ลบคำขอเลขที่ ${loan.requestNo} (${loan.patientName} - ${loan.equipmentCode})`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${LOANS_COL}/${loan.id}`);
  }
}

// Compute effective calibration status dynamically from dates and stored flag
export function getEffectiveCalibrationStatus(item: MedicalEquipment): CalibrationStatus {
  if (item.calibrationStatus === 'not_required') return 'not_required';
  if (item.calibrationStatus === 'overdue') return 'overdue';

  if (item.nextCalibrationDate) {
    const due = new Date(item.nextCalibrationDate);
    if (!Number.isNaN(due.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      due.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return 'overdue';
      if (diffDays <= 30) return 'due_soon';
      return 'calibrated';
    }
  }

  return item.calibrationStatus || 'untracked';
}

// Subscribe to maintenance and calibration logs
export function subscribeToMaintenanceLogs(callback: (logs: MaintenanceLog[]) => void) {
  const q = query(
    collection(db, MAINTENANCE_LOGS_COL),
    orderBy('performedDate', 'desc'),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MaintenanceLog[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<MaintenanceLog, 'id'>),
      }));
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, MAINTENANCE_LOGS_COL);
    }
  );
}

// Add a maintenance or calibration record and sync equipment summary
export async function addMaintenanceLog(
  data: {
    equipment: MedicalEquipment;
    maintenanceType: MaintenanceLog['maintenanceType'];
    performedDate: string;
    performedBy: string;
    vendorOrUnit?: string;
    details: string;
    cost?: number;
    calibrationResult?: MaintenanceLog['calibrationResult'];
    nextDueDate?: string;
    certificateNo?: string;
    equipmentStatusAfter?: MedicalEquipment['status'];
  },
  actorName: string
): Promise<MaintenanceLog | undefined> {
  try {
    const docRef = doc(collection(db, MAINTENANCE_LOGS_COL));
    const now = new Date().toISOString();

    const payload: MaintenanceLog = {
      id: docRef.id,
      equipmentId: data.equipment.id.slice(0, 128),
      equipmentCode: data.equipment.code.trim().slice(0, 50),
      equipmentName: data.equipment.name.trim().slice(0, 150),
      maintenanceType: data.maintenanceType,
      performedDate: data.performedDate.trim().slice(0, 30),
      performedBy: data.performedBy.trim().slice(0, 120),
      details: data.details.trim().slice(0, 600),
      createdAt: now,
      updatedAt: now,
    };

    if (data.vendorOrUnit && data.vendorOrUnit.trim()) {
      payload.vendorOrUnit = data.vendorOrUnit.trim().slice(0, 150);
    }
    if (typeof data.cost === 'number' && Number.isFinite(data.cost) && data.cost >= 0) {
      payload.cost = Math.min(10000000, data.cost);
    }
    if (data.calibrationResult) {
      payload.calibrationResult = data.calibrationResult;
    }
    if (data.nextDueDate && data.nextDueDate.trim()) {
      payload.nextDueDate = data.nextDueDate.trim().slice(0, 30);
    }
    if (data.certificateNo && data.certificateNo.trim()) {
      payload.certificateNo = data.certificateNo.trim().slice(0, 80);
    }
    if (data.equipmentStatusAfter) {
      payload.equipmentStatusAfter = data.equipmentStatusAfter;
    }

    await setDoc(docRef, payload);

    // Sync summary fields onto the equipment document
    const equipUpdates: Partial<MedicalEquipment> = {
      lastMaintenanceDate: payload.performedDate,
      updatedAt: now,
    };

    const isCalibrationEvent =
      data.maintenanceType === 'calibration' ||
      (data.calibrationResult && data.calibrationResult !== 'not_applicable');

    if (isCalibrationEvent) {
      equipUpdates.lastCalibrationDate = payload.performedDate;
      if (payload.nextDueDate) {
        equipUpdates.nextCalibrationDate = payload.nextDueDate;
      }

      if (data.calibrationResult === 'failed') {
        equipUpdates.calibrationStatus = 'overdue';
      } else if (payload.nextDueDate) {
        const due = new Date(payload.nextDueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        equipUpdates.calibrationStatus =
          diffDays < 0 ? 'overdue' : diffDays <= 30 ? 'due_soon' : 'calibrated';
      } else {
        equipUpdates.calibrationStatus = 'calibrated';
      }
    }

    if (data.equipmentStatusAfter) {
      equipUpdates.status = data.equipmentStatusAfter;
    }

    const equipRef = doc(db, EQUIPMENT_COL, data.equipment.id);
    await updateDoc(equipRef, equipUpdates);

    const typeTextMap: Record<MaintenanceLog['maintenanceType'], string> = {
      preventive: 'บำรุงรักษาตามรอบ',
      repair: 'ซ่อมแซมแก้ไข',
      calibration: 'สอบเทียบเครื่องมือ (Calibration)',
      cleaning: 'ทำความสะอาด/ฆ่าเชื้อ',
      inspection: 'ตรวจเช็คสภาพ',
    };

    await addAuditLog(
      `บันทึก${typeTextMap[data.maintenanceType]}`,
      `รหัส ${payload.equipmentCode} (${payload.equipmentName}) · ${payload.details.slice(0, 120)}`,
      actorName
    );

    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, MAINTENANCE_LOGS_COL);
  }
}

// Quick calibration status update (e.g., mark as not_required or set dates directly)
export async function updateEquipmentCalibrationMeta(
  equipmentId: string,
  equipmentCode: string,
  updates: {
    calibrationStatus: CalibrationStatus;
    lastCalibrationDate?: string;
    nextCalibrationDate?: string;
  },
  actorName: string
) {
  try {
    const equipRef = doc(db, EQUIPMENT_COL, equipmentId);
    const now = new Date().toISOString();
    await updateDoc(equipRef, {
      calibrationStatus: updates.calibrationStatus,
      lastCalibrationDate: updates.lastCalibrationDate || '',
      nextCalibrationDate: updates.nextCalibrationDate || '',
      updatedAt: now,
    });
    await addAuditLog(
      'อัปเดตสถานะการสอบเทียบ',
      `รหัส ${equipmentCode} · สถานะสอบเทียบ: ${updates.calibrationStatus}`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${EQUIPMENT_COL}/${equipmentId}`);
  }
}

// Delete a maintenance log entry
export async function deleteMaintenanceLog(
  log: MaintenanceLog,
  actorName: string
) {
  try {
    const docRef = doc(db, MAINTENANCE_LOGS_COL, log.id);
    await deleteDoc(docRef);
    await addAuditLog(
      'ลบประวัติการบำรุงรักษา',
      `รหัส ${log.equipmentCode} · รายการวันที่ ${log.performedDate}`,
      actorName
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MAINTENANCE_LOGS_COL}/${log.id}`);
  }
}

// Subscribe to return due-date reminder history logs (real-time, bounded)
export function subscribeToReminderLogs(
  callback: (logs: ReminderLog[]) => void,
  onSync?: (timestamp: string) => void
) {
  const q = query(
    collection(db, REMINDER_LOGS_COL),
    orderBy('sentAt', 'desc'),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReminderLog[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<ReminderLog, 'id'>),
      }));
      callback(items);
      if (onSync) onSync(new Date().toISOString());
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, REMINDER_LOGS_COL);
    }
  );
}

// Create a return reminder notification record in Firebase Firestore
export async function addReminderLog(
  data: {
    loan: LoanRecord;
    channel: ReminderChannel;
    reminderType: ReminderType;
    message: string;
    recipientLineId?: string;
    status?: 'sent' | 'logged';
    note?: string;
  },
  actorName: string
): Promise<ReminderLog | undefined> {
  try {
    const docRef = doc(collection(db, REMINDER_LOGS_COL));
    const now = new Date().toISOString();

    const payload: ReminderLog = {
      id: docRef.id,
      loanId: data.loan.id.slice(0, 128),
      requestNo: data.loan.requestNo.trim().slice(0, 50),
      equipmentId: data.loan.equipmentId.slice(0, 128),
      equipmentCode: data.loan.equipmentCode.trim().slice(0, 50),
      equipmentName: data.loan.equipmentName.trim().slice(0, 150),
      patientName: data.loan.patientName.trim().slice(0, 150),
      caregiverName: data.loan.caregiverName.trim().slice(0, 150),
      recipientPhone: (data.loan.caregiverPhone || '').trim().slice(0, 30),
      channel: data.channel,
      reminderType: data.reminderType,
      expectedReturnDate: (data.loan.expectedReturnDate || '-').trim().slice(0, 30),
      message: data.message.trim().slice(0, 1000),
      sentBy: (actorName || 'เจ้าหน้าที่ อ.ดอนพุด').trim().slice(0, 120),
      sentAt: now,
      status: data.status || 'sent',
    };

    const cleanLineId = (data.recipientLineId ?? data.loan.caregiverLineId ?? '').trim();
    if (cleanLineId) {
      payload.recipientLineId = cleanLineId.slice(0, 100);
    }
    if (data.note && data.note.trim()) {
      payload.note = data.note.trim().slice(0, 300);
    }

    await setDoc(docRef, payload);

    const channelLabelMap: Record<ReminderChannel, string> = {
      line: 'LINE',
      sms: 'SMS',
      copy_message: 'คัดลอกข้อความ',
      phone: 'โทรศัพท์',
    };

    await addAuditLog(
      'แจ้งเตือนกำหนดคืนอุปกรณ์',
      `คำขอ ${payload.requestNo} (${payload.patientName}) ผ่าน ${channelLabelMap[payload.channel]} · อุปกรณ์ ${payload.equipmentCode}`,
      actorName,
      data.loan.id
    );

    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, REMINDER_LOGS_COL);
  }
}

// Save/update caregiver LINE ID on a loan record
export async function updateLoanCaregiverLineId(
  loanId: string,
  lineId: string
) {
  try {
    const loanRef = doc(db, LOANS_COL, loanId);
    const cleaned = lineId.trim().slice(0, 100);
    await updateDoc(loanRef, {
      caregiverLineId: cleaned ? cleaned : deleteField(),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${LOANS_COL}/${loanId}`);
  }
}

// Delete a reminder log entry
export async function deleteReminderLog(log: ReminderLog, actorName: string) {
  try {
    const docRef = doc(db, REMINDER_LOGS_COL, log.id);
    await deleteDoc(docRef);
    await addAuditLog(
      'ลบประวัติการแจ้งเตือนคืน',
      `คำขอ ${log.requestNo} (${log.patientName}) ช่องทาง ${log.channel}`,
      actorName,
      log.loanId
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${REMINDER_LOGS_COL}/${log.id}`);
  }
}


