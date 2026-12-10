import {
  collection,
  doc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminRecord,
  AuditLog,
  LoanRecord,
  MedicalEquipment,
  SystemSettings,
} from '../types';
import { addAuditLog, DEFAULT_SYSTEM_SETTINGS } from './dbService';
import firebaseConfig from '../../firebase-applet-config.json';

export type BackupExportScope = 'full' | 'template';

export interface SystemBackupPayload {
  schemaVersion: '1.0';
  exportScope: BackupExportScope;
  appName: string;
  exportedAt: string;
  exportedBy: string;
  sourceProjectId: string;
  sourceDatabaseId: string;
  summary: {
    equipmentCount: number;
    loansCount: number;
    auditLogsCount: number;
    adminsCount: number;
  };
  data: {
    systemSettings: SystemSettings;
    equipment: MedicalEquipment[];
    loans: LoanRecord[];
    auditLogs: AuditLog[];
    admins: AdminRecord[];
  };
}

export interface RestoreResult {
  restoredSettings: boolean;
  equipmentCount: number;
  loansCount: number;
  deletedEquipmentCount: number;
  deletedLoansCount: number;
}

export function buildBackupPayload(params: {
  scope: BackupExportScope;
  systemSettings: SystemSettings;
  equipment: MedicalEquipment[];
  loans: LoanRecord[];
  auditLogs: AuditLog[];
  admins: AdminRecord[];
  actorName: string;
}): SystemBackupPayload {
  const { scope, systemSettings, equipment, loans, auditLogs, admins, actorName } = params;
  const now = new Date().toISOString();

  // Template mode excludes patient PII (loans & audit logs) and resets equipment statuses to available
  const exportedEquipment =
    scope === 'template'
      ? equipment.map((item) => ({
          ...item,
          status: 'available' as const,
        }))
      : equipment;

  const exportedLoans = scope === 'template' ? [] : loans;
  const exportedLogs = scope === 'template' ? [] : auditLogs;

  return {
    schemaVersion: '1.0',
    exportScope: scope,
    appName: systemSettings.appName,
    exportedAt: now,
    exportedBy: actorName,
    sourceProjectId: firebaseConfig.projectId,
    sourceDatabaseId: firebaseConfig.firestoreDatabaseId,
    summary: {
      equipmentCount: exportedEquipment.length,
      loansCount: exportedLoans.length,
      auditLogsCount: exportedLogs.length,
      adminsCount: admins.length,
    },
    data: {
      systemSettings,
      equipment: exportedEquipment,
      loans: exportedLoans,
      auditLogs: exportedLogs,
      admins,
    },
  };
}

export async function downloadSystemBackupJson(params: {
  scope: BackupExportScope;
  systemSettings: SystemSettings;
  equipment: MedicalEquipment[];
  loans: LoanRecord[];
  auditLogs: AuditLog[];
  admins: AdminRecord[];
  actorName: string;
}): Promise<SystemBackupPayload> {
  const payload = buildBackupPayload(params);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filePrefix =
    params.scope === 'template' ? 'rphst_template_equipment' : 'upakorn_full_backup';
  const fileName = `${filePrefix}_${dateStamp}.json`;

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  try {
    await addAuditLog(
      params.scope === 'template'
        ? 'ส่งออกแม่แบบคลังอุปกรณ์ (.json)'
        : 'สำรองข้อมูลระบบทั้งหมด (.json)',
      `ส่งออกไฟล์ ${fileName} (อุปกรณ์ ${payload.summary.equipmentCount} ชิ้น, รายการยืม ${payload.summary.loansCount} รายการ)`,
      params.actorName
    );
  } catch {
    // Do not block download if audit write fails offline
  }

  return payload;
}

export function parseAndValidateBackupJson(rawText: string): SystemBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('ไฟล์ไม่ใช่รูปแบบ JSON ที่ถูกต้อง ไม่สามารถอ่านข้อมูลได้');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('โครงสร้างไฟล์ JSON ไม่ถูกต้อง');
  }

  const obj = parsed as Record<string, unknown>;
  const data = obj.data as Record<string, unknown> | undefined;

  if (!data || typeof data !== 'object') {
    throw new Error('ไม่พบหมวดข้อมูลหลัก ("data") ในไฟล์สำรองข้อมูล');
  }

  const equipmentList = Array.isArray(data.equipment) ? data.equipment : null;
  if (!equipmentList) {
    throw new Error('ไม่พบรายการอุปกรณ์ ("data.equipment") ในไฟล์สำรองข้อมูล');
  }

  for (const item of equipmentList) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as MedicalEquipment).code !== 'string' ||
      typeof (item as MedicalEquipment).name !== 'string'
    ) {
      throw new Error('พบรายการอุปกรณ์ที่มีโครงสร้างไม่สมบูรณ์ (ขาดรหัสหรือชื่ออุปกรณ์)');
    }
  }

  const loansList = Array.isArray(data.loans) ? (data.loans as LoanRecord[]) : [];
  const auditLogsList = Array.isArray(data.auditLogs) ? (data.auditLogs as AuditLog[]) : [];
  const adminsList = Array.isArray(data.admins) ? (data.admins as AdminRecord[]) : [];
  const settingsObj =
    data.systemSettings && typeof data.systemSettings === 'object'
      ? {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...(data.systemSettings as Partial<SystemSettings>),
          id: 'main',
        }
      : DEFAULT_SYSTEM_SETTINGS;

  const scope: BackupExportScope =
    obj.exportScope === 'template' ? 'template' : 'full';

  return {
    schemaVersion: '1.0',
    exportScope: scope,
    appName: typeof obj.appName === 'string' ? obj.appName : settingsObj.appName,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    exportedBy: typeof obj.exportedBy === 'string' ? obj.exportedBy : 'ไม่ระบุ',
    sourceProjectId: typeof obj.sourceProjectId === 'string' ? obj.sourceProjectId : '-',
    sourceDatabaseId: typeof obj.sourceDatabaseId === 'string' ? obj.sourceDatabaseId : '-',
    summary: {
      equipmentCount: equipmentList.length,
      loansCount: loansList.length,
      auditLogsCount: auditLogsList.length,
      adminsCount: adminsList.length,
    },
    data: {
      systemSettings: settingsObj,
      equipment: equipmentList as MedicalEquipment[],
      loans: loansList,
      auditLogs: auditLogsList,
      admins: adminsList,
    },
  };
}

async function commitOperationsInBatches(
  operations: Array<(batch: ReturnType<typeof writeBatch>) => void>
) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function restoreFromBackupJson(
  payload: SystemBackupPayload,
  options: {
    mode: 'merge' | 'replace';
    includeEquipment: boolean;
    includeLoans: boolean;
    includeSettings: boolean;
  },
  actorName: string
): Promise<RestoreResult> {
  const operations: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  let deletedEquipmentCount = 0;
  let deletedLoansCount = 0;
  let restoredEquipmentCount = 0;
  let restoredLoansCount = 0;
  const now = new Date().toISOString();

  try {
    // Optional overwrite clear before restoring
    if (options.mode === 'replace') {
      if (options.includeEquipment) {
        const existingEquipSnap = await getDocs(collection(db, 'equipment'));
        existingEquipSnap.forEach((docSnap) => {
          deletedEquipmentCount += 1;
          operations.push((batch) => batch.delete(docSnap.ref));
        });
      }
      if (options.includeLoans) {
        const existingLoansSnap = await getDocs(collection(db, 'loans'));
        existingLoansSnap.forEach((docSnap) => {
          deletedLoansCount += 1;
          operations.push((batch) => batch.delete(docSnap.ref));
        });
      }
    }

    // Restore System Settings (validated by firestore.rules)
    if (options.includeSettings && payload.data.systemSettings) {
      const s = payload.data.systemSettings;
      const cleanedLocations = (Array.isArray(s.locations) ? s.locations : DEFAULT_SYSTEM_SETTINGS.locations)
        .map((loc) => String(loc).trim())
        .filter((loc) => loc.length > 0)
        .slice(0, 30);

      const safeSettings: SystemSettings = {
        id: 'main',
        appName: String(s.appName || DEFAULT_SYSTEM_SETTINGS.appName).trim().slice(0, 150),
        appSubtitle: String(s.appSubtitle || DEFAULT_SYSTEM_SETTINGS.appSubtitle).trim().slice(0, 250),
        organizationName: String(s.organizationName || DEFAULT_SYSTEM_SETTINGS.organizationName)
          .trim()
          .slice(0, 200),
        serviceNetworkLabel: String(
          s.serviceNetworkLabel || DEFAULT_SYSTEM_SETTINGS.serviceNetworkLabel
        )
          .trim()
          .slice(0, 300),
        welcomeDescription: String(
          s.welcomeDescription || DEFAULT_SYSTEM_SETTINGS.welcomeDescription
        )
          .trim()
          .slice(0, 600),
        contactPhone: String(s.contactPhone || DEFAULT_SYSTEM_SETTINGS.contactPhone)
          .trim()
          .slice(0, 60),
        defaultLoanDays: Math.min(3650, Math.max(1, Number(s.defaultLoanDays) || 90)),
        locations:
          cleanedLocations.length > 0 ? cleanedLocations : DEFAULT_SYSTEM_SETTINGS.locations,
        updatedAt: now,
        updatedBy: actorName.trim().slice(0, 120),
      };

      const settingsRef = doc(db, 'systemSettings', 'main');
      operations.push((batch) => batch.set(settingsRef, safeSettings, { merge: true }));
    }

    // Restore Equipment
    if (options.includeEquipment) {
      for (const item of payload.data.equipment) {
        const docRef = item.id
          ? doc(db, 'equipment', item.id)
          : doc(collection(db, 'equipment'));
        const equipRecord: MedicalEquipment = {
          ...item,
          id: docRef.id,
          updatedAt: item.updatedAt || now,
          createdAt: item.createdAt || now,
        };
        operations.push((batch) =>
          batch.set(docRef, equipRecord, { merge: options.mode === 'merge' })
        );
        restoredEquipmentCount += 1;
      }
    }

    // Restore Loans
    if (options.includeLoans) {
      for (const loan of payload.data.loans) {
        const docRef = loan.id ? doc(db, 'loans', loan.id) : doc(collection(db, 'loans'));
        const loanRecord: LoanRecord = {
          ...loan,
          id: docRef.id,
          updatedAt: loan.updatedAt || now,
          createdAt: loan.createdAt || now,
        };
        operations.push((batch) =>
          batch.set(docRef, loanRecord, { merge: options.mode === 'merge' })
        );
        restoredLoansCount += 1;
      }
    }

    await commitOperationsInBatches(operations);

    await addAuditLog(
      'นำเข้า/กู้คืนข้อมูลจากไฟล์ JSON',
      `โหมด: ${options.mode === 'replace' ? 'แทนที่ทั้งหมด' : 'ผสานข้อมูล'} · นำเข้าอุปกรณ์ ${restoredEquipmentCount} ชิ้น, รายการยืม ${restoredLoansCount} รายการ`,
      actorName
    );

    return {
      restoredSettings: options.includeSettings,
      equipmentCount: restoredEquipmentCount,
      loansCount: restoredLoansCount,
      deletedEquipmentCount,
      deletedLoansCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backup/restore');
    throw error;
  }
}
