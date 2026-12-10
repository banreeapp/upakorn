import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Printer,
  Download,
  Copy,
  Check,
  Building2,
  Database,
  ShieldCheck,
  Terminal,
  QrCode,
  FileJson,
  CheckCircle2,
} from 'lucide-react';
import { SystemSettings } from '../types';
import { DEFAULT_SYSTEM_SETTINGS } from '../services/dbService';

interface DeploymentGuideModalProps {
  systemSettings?: SystemSettings;
  onClose: () => void;
}

const FIREBASE_CONFIG_TEMPLATE = `{
  "projectId": "your-rphst-project-id",
  "appId": "1:000000000000:web:xxxxxxxxxxxxxx",
  "apiKey": "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  "authDomain": "your-rphst-project-id.firebaseapp.com",
  "firestoreDatabaseId": "(default)",
  "storageBucket": "your-rphst-project-id.firebasestorage.app",
  "messagingSenderId": "000000000000"
}`;

const DEPLOY_COMMANDS = `# 1. ติดตั้งไลบรารีที่จำเป็น (ต้องมี Node.js v20 ขึ้นไป)
npm install

# 2. ทดสอบเปิดระบบบนเครื่องเพื่อตรวจสอบความถูกต้อง
npm run dev

# 3. สร้างไฟล์สำหรับใช้งานจริง (Production Build)
npm run build

# 4. นำขึ้นระบบออนไลน์ผ่าน Firebase Hosting
npm install -g firebase-tools
firebase login
firebase init hosting   # เลือกโฟลเดอร์ dist และตั้งค่า Single-page app: Yes
firebase deploy`;

export const FULL_GUIDE_MARKDOWN = `# คู่มือการติดตั้งและการนำไปใช้งานใน รพ.สต. อื่นๆ
ระบบบริหารจัดการการยืม-คืนอุปกรณ์การแพทย์สำหรับผู้ป่วยในชุมชน (ต้นแบบ อ.ดอนพุด จ.สระบุรี)

---

## ๑. เลือกรูปแบบการนำไปใช้งาน (Deployment Options)

### รูปแบบที่ ๑: ใช้งานร่วมกันในเครือข่ายอำเภอเดียวกัน (แนะนำสำหรับ รพ.สต. ใน อ.ดอนพุด)
* ไม่ต้องติดตั้งระบบใหม่ ใช้ URL และฐานข้อมูลกลางร่วมกัน
* เข้าไปที่เมนู **ผู้ดูแลระบบ > แก้ไขข้อมูลระบบ** แล้วเพิ่มชื่อ รพ.สต. ลงใน **รายชื่อสถานที่จัดเก็บอุปกรณ์ / หน่วยบริการ**
* เพิ่ม Firebase UID ของเจ้าหน้าที่ รพ.สต. แห่งนั้นในรายชื่อผู้ดูแลระบบ

### รูปแบบที่ ๒: ติดตั้งแยกอิสระสำหรับ รพ.สต. นอกพื้นที่ / ต่างอำเภอ
* แยกฐานข้อมูล **Firebase Project** ของ รพ.สต. แห่งใหม่ เพื่อแยกข้อมูลผู้ป่วยตามกฎหมาย **PDPA พ.ศ. ๒๕๖๒**
* สามารถส่งออกไฟล์ **แม่แบบคลังอุปกรณ์ (.json)** จากระบบต้นแบบเพื่อนำไปตั้งต้นที่ รพ.สต. ใหม่ได้ทันที

---

## ๒. ขั้นตอนการสร้างฐานข้อมูล Firebase สำหรับ รพ.สต. แห่งใหม่

1. เข้าสู่ **Firebase Console** (https://console.firebase.google.com) ด้วยบัญชี Google ของหน่วยงาน
2. กด **Create a project** ตั้งชื่อโปรเจกต์ เช่น \`rphst-banri-equipment\`
3. เปิดใช้งาน **Cloud Firestore**:
   * เลือก Create database -> เลือก Region \`asia-southeast1 (Singapore)\` เพื่อความรวดเร็วในการเชื่อมต่อ
4. เปิดใช้งาน **Authentication**:
   * ไปที่ Sign-in method -> เปิดใช้งานผู้ให้บริการ **Google**
5. คัดลอกค่า Web App Configuration มาบันทึกในไฟล์ \`firebase-applet-config.json\` ที่รากโปรเจกต์:

\`\`\`json
${FIREBASE_CONFIG_TEMPLATE}
\`\`\`

6. ตั้งค่าผู้ดูแลระบบสูงสุด (Super Admin):
   * นำ Firebase UID ของผู้ดูแลระบบ รพ.สต. แห่งใหม่ไปอัปเดตในไฟล์ \`firestore.rules\` (ฟังก์ชัน \`isAdmin()\`) และค่า \`SUPER_ADMIN_UID\` ใน \`src/services/dbService.ts\`
   * อัปโหลดกฎความปลอดภัยจากไฟล์ \`firestore.rules\` ที่เมนู Firestore Database -> Rules

---

## ๓. ขั้นตอนการติดตั้งซอร์สโค้ดและเผยแพร่ระบบ (Build & Hosting)

\`\`\`bash
${DEPLOY_COMMANDS}
\`\`\`

---

## ๔. การตั้งค่าเริ่มต้นหลังติดตั้ง (Post-Installation Checklist)

1. **แก้ไขข้อมูลหน่วยงานในระบบ**:
   * เปิดหน้า **ผู้ดูแลระบบ > แก้ไขข้อมูลระบบและหน่วยงาน**
   * เปลี่ยนชื่อระบบ, ชื่อ รพ.สต., เบอร์โทรติดต่อ, ระยะเวลายืมเริ่มต้น (ค่ามาตรฐาน 90 วัน) และรายชื่อจุดบริการย่อย
2. **นำเข้าข้อมูลตั้งต้นจากไฟล์ \`.json\`**:
   * ใช้เมนู **ระบบสำรองและกู้คืนข้อมูลรูปแบบ .json** เลือกไฟล์แม่แบบอุปกรณ์ (\`rphst_template_equipment_*.json\`) แล้วกดนำเข้า
   * เพิ่มมูลค่าครุภัณฑ์ (บาท) ในแต่ละรายการ เพื่อใช้คำนวณรายงานสรุปมูลค่าประจำเดือน
3. **พิมพ์สติกเกอร์ QR Code ติดอุปกรณ์**:
   * ไปที่เมนู **คลังอุปกรณ์การแพทย์ > พิมพ์ชุด QR (A4)** พิมพ์สติกเกอร์ติดบนครุภัณฑ์ทุกชิ้นเพื่อใช้สแกนตรวจสอบและส่งมอบ-รับคืนหน้างาน

---

## ๕. แนวปฏิบัติการสำรองข้อมูลและ PDPA ประจำเดือน

* **สำรองข้อมูลทุกสัปดาห์**: กด **สำรองข้อมูลฉบับสมบูรณ์ (.json)** ในหน้าผู้ดูแลระบบ เก็บไว้ใน Google Drive ของหน่วยงาน หรือ Flash Drive สำรอง
* **ออกรายงานประจำเดือน**: กด **พิมพ์รายงานประจำเดือน (PDF)** หรือ **ส่งออก Excel (CSV)** เพื่อสรุปยอดยืม-คืนและมูลค่าครุภัณฑ์เสนอผู้บริหาร รพ.สต./สสอ.
* **ความปลอดภัยข้อมูลส่วนบุคคล (PDPA)**: ปกปิดเลขบัตรประชาชน 13 หลักและเบอร์โทรในหน้าจอปกติ เปิดดูเฉพาะเจ้าหน้าที่ที่ได้รับมอบหมาย และตรวจสอบกฎความปลอดภัย \`firestore.rules\` ให้รองรับการยืนยันตัวตนก่อนเปิดใช้งานสาธารณะ
`;

export const DeploymentGuideModal: React.FC<DeploymentGuideModalProps> = ({
  systemSettings = DEFAULT_SYSTEM_SETTINGS,
  onClose,
}) => {
  const [copiedBlock, setCopiedBlock] = useState<'config' | 'cmd' | null>(null);

  const handleCopy = (text: string, key: 'config' | 'cmd') => {
    navigator.clipboard.writeText(text);
    setCopiedBlock(key);
    setTimeout(() => setCopiedBlock(null), 2000);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob(['\uFEFF' + FULL_GUIDE_MARKDOWN], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'คู่มือการติดตั้งและใช้งาน_รพ.สต.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const GuideBody = ({ isPrint = false }: { isPrint?: boolean }) => (
    <div
      className={
        isPrint
          ? 'bg-white text-slate-900 text-xs leading-relaxed space-y-5'
          : 'p-6 sm:p-8 text-slate-800 text-xs leading-relaxed space-y-6 bg-white'
      }
    >
      {/* Document Title */}
      <div className="border-b-2 border-slate-800 pb-4">
        <p className="text-[11px] font-semibold text-teal-800">
          {systemSettings.organizationName}
        </p>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 font-['Prompt'] mt-0.5">
          คู่มือการติดตั้งและการนำไปใช้งานใน รพ.สต. อื่นๆ
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          เอกสารแนวทางการขยายผลระบบยืม-คืนอุปกรณ์การแพทย์ ({systemSettings.appName})
          สำหรับโรงพยาบาลส่งเสริมสุขภาพตำบลและเครือข่ายบริการปฐมภูมิ
        </p>
      </div>

      {/* Step 1: Deployment Modes */}
      <section className="space-y-2.5 break-inside-avoid">
        <h2 className="text-sm font-bold text-slate-900 font-['Prompt'] flex items-center gap-2 border-l-4 border-teal-700 pl-2">
          <Building2 className="w-4 h-4 text-teal-700" />
          ๑. รูปแบบการนำไปใช้งาน (เลือกตามบริบทพื้นที่)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-teal-200 bg-teal-50/40 print:bg-white print:border-slate-300">
            <h3 className="font-bold text-teal-900 mb-1">
              แบบที่ ๑: ใช้ร่วมกันในเครือข่ายอำเภอเดียวกัน
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
              <li>ใช้ URL และฐานข้อมูลเดียวกัน (ไม่ต้องติดตั้งซ้ำ)</li>
              <li>เพิ่มชื่อ รพ.สต. ในเมนู <strong>ผู้ดูแลระบบ → สถานที่จัดเก็บ</strong></li>
              <li>เพิ่ม UID เจ้าหน้าที่ รพ.สต. เข้าในรายชื่อผู้ดูแลระบบ</li>
              <li>สามารถโอนย้ายหรือยืมอุปกรณ์ข้าม รพ.สต. ในอำเภอได้ทันที</li>
            </ul>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-300 bg-slate-50/60 print:bg-white">
            <h3 className="font-bold text-slate-900 mb-1">
              แบบที่ ๒: ติดตั้งแยกอิสระสำหรับ รพ.สต. นอกพื้นที่
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 text-[11px]">
              <li>สร้างโปรเจกต์ Firebase ใหม่ของ รพ.สต. นั้นๆ แยกฐานข้อมูล 100%</li>
              <li>ข้อมูลผู้ป่วยและ PDPA เป็นเอกเทศภายในหน่วยงานของตนเอง</li>
              <li>ส่งออกไฟล์ <strong>แม่แบบอุปกรณ์ (.json)</strong> จากเครื่องต้นแบบไปนำเข้าได้</li>
              <li>ปรับชื่อหน่วยงาน เบอร์ติดต่อ และคลังย่อยได้ผ่านหน้าเว็บทันที</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Step 2: Firebase Setup */}
      <section className="space-y-2.5 break-inside-avoid">
        <h2 className="text-sm font-bold text-slate-900 font-['Prompt'] flex items-center gap-2 border-l-4 border-teal-700 pl-2">
          <Database className="w-4 h-4 text-teal-700" />
          ๒. การเตรียมโปรเจกต์ Firebase สำหรับ รพ.สต. แห่งใหม่ (สำหรับแบบที่ ๒)
        </h2>
        <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">
          <li>
            เข้าสู่ <strong>Firebase Console</strong> (<span className="font-mono">console.firebase.google.com</span>) แล้วกด <strong>Create a project</strong>
          </li>
          <li>
            ไปที่เมนู <strong>Build → Firestore Database</strong> กด Create database และเลือกโซน{' '}
            <strong className="font-mono">asia-southeast1 (Singapore)</strong> เพื่อความรวดเร็วในการใช้งานในประเทศไทย
          </li>
          <li>
            ไปที่เมนู <strong>Build → Authentication → Sign-in method</strong> และเปิดใช้งาน <strong>Google</strong>
          </li>
          <li>
            สร้าง Web App ใน Project Settings แล้วนำค่า Config มาวางแทนที่ในไฟล์{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
              firebase-applet-config.json
            </code>
          </li>
        </ol>

        <div className="relative rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] overflow-x-auto">
          {!isPrint && (
            <button
              type="button"
              onClick={() => handleCopy(FIREBASE_CONFIG_TEMPLATE, 'config')}
              className="no-print absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-700 hover:bg-slate-600 px-2.5 py-1 text-[10px] text-white transition"
            >
              {copiedBlock === 'config' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>คัดลอก JSON</span>
                </>
              )}
            </button>
          )}
          <pre className="whitespace-pre">{FIREBASE_CONFIG_TEMPLATE}</pre>
        </div>
      </section>

      {/* Step 3: Security Rules & Super Admin UID */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-sm font-bold text-slate-900 font-['Prompt'] flex items-center gap-2 border-l-4 border-teal-700 pl-2">
          <ShieldCheck className="w-4 h-4 text-teal-700" />
          ๓. การตั้งค่าสิทธิ์ผู้ดูแลระบบสูงสุด (Super Admin) และ Firestore Rules
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
          <li>
            ตรวจสอบ Firebase UID ของเจ้าหน้าที่ผู้ดูแลระบบหลักประจำ รพ.สต. จากหน้า Firebase Authentication
          </li>
          <li>
            แก้ไขค่า <code className="font-mono bg-slate-100 px-1 rounded">SUPER_ADMIN_UID</code> ใน{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">src/services/dbService.ts</code>{' '}
            และฟังก์ชัน <code className="font-mono bg-slate-100 px-1 rounded">isAdmin()</code> ในไฟล์{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">firestore.rules</code>
          </li>
          <li>
            อัปโหลดไฟล์ <code className="font-mono bg-slate-100 px-1 rounded">firestore.rules</code>{' '}
            ที่ Firestore Database → Rules (แนะนำให้ตรวจสอบและเข้มงวดกฎการเข้าถึงตามสิทธิ์ก่อนเปิดใช้งานจริงในวงกว้าง)
          </li>
        </ul>
      </section>

      {/* Step 4: Build & Hosting */}
      <section className="space-y-2.5 break-inside-avoid">
        <h2 className="text-sm font-bold text-slate-900 font-['Prompt'] flex items-center gap-2 border-l-4 border-teal-700 pl-2">
          <Terminal className="w-4 h-4 text-teal-700" />
          ๔. การ Build และเผยแพร่เว็บแอปพลิเคชัน (Deployment)
        </h2>
        <div className="relative rounded-xl bg-slate-900 text-slate-100 p-3.5 font-mono text-[11px] overflow-x-auto">
          {!isPrint && (
            <button
              type="button"
              onClick={() => handleCopy(DEPLOY_COMMANDS, 'cmd')}
              className="no-print absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-700 hover:bg-slate-600 px-2.5 py-1 text-[10px] text-white transition"
            >
              {copiedBlock === 'cmd' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>คัดลอกคำสั่ง</span>
                </>
              )}
            </button>
          )}
          <pre className="whitespace-pre">{DEPLOY_COMMANDS}</pre>
        </div>
      </section>

      {/* Step 5: Setup Checklist */}
      <section className="space-y-2.5 break-inside-avoid">
        <h2 className="text-sm font-bold text-slate-900 font-['Prompt'] flex items-center gap-2 border-l-4 border-teal-700 pl-2">
          <CheckCircle2 className="w-4 h-4 text-teal-700" />
          ๕. ขั้นตอนการเริ่มใช้งานวันแรก (Go-Live Checklist)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-teal-700" />
              <span>๑) ตั้งค่าชื่อหน่วยงาน</span>
            </div>
            <p className="text-[11px] text-slate-600">
              ไปที่แท็บ <strong>ผู้ดูแลระบบ → แก้ไขข้อมูลระบบ</strong> เปลี่ยนชื่อระบบ ชื่อ รพ.สต. เบอร์โทร และรายชื่อสถานที่จัดเก็บให้ตรงกับพื้นที่
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <FileJson className="w-3.5 h-3.5 text-amber-600" />
              <span>๒) นำเข้าแม่แบบ .json</span>
            </div>
            <p className="text-[11px] text-slate-600">
              นำเข้าไฟล์ <code className="font-mono">rphst_template_equipment_*.json</code> เพื่อตั้งต้นทะเบียนอุปกรณ์และกำหนดมูลค่าครุภัณฑ์ (บาท)
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 print:bg-white space-y-1">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-teal-700" />
              <span>๓) ติดป้ายสติกเกอร์ QR</span>
            </div>
            <p className="text-[11px] text-slate-600">
              เข้าเมนู <strong>คลังอุปกรณ์ → พิมพ์ชุด QR (A4)</strong> พิมพ์ติดครุภัณฑ์ทุกชิ้นเพื่อให้ อสม. และเจ้าหน้าที่สแกนยืม-คืนได้ทันที
            </p>
          </div>
        </div>
      </section>

      <div className="pt-3 border-t border-slate-200 text-[10px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          คำแนะนำการบำรุงรักษา: สำรองข้อมูลเป็นไฟล์ <strong>.json</strong> ทุกสัปดาห์ และออกรายงานประจำเดือน (PDF/CSV) เพื่อส่งสรุปผู้บริหาร
        </span>
        <span className="font-mono">ติดต่อประสานงานต้นแบบ: {systemSettings.contactPhone}</span>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6 backdrop-blur-xs flex justify-center items-start">
        <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden my-2 border border-slate-200">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-slate-50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800 font-['Prompt']">
                  คู่มือการติดตั้งและการนำไปใช้งานใน รพ.สต. อื่นๆ
                </h2>
                <p className="text-xs text-slate-500">
                  แนวทางการติดตั้ง Firebase, การย้ายข้อมูลด้วยไฟล์ .json และขั้นตอนใช้งานจริง
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 px-3 py-2 text-xs font-semibold transition"
              >
                <Download className="w-4 h-4 text-teal-700" />
                <span>ดาวน์โหลด (.md)</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์คู่มือ / PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                aria-label="ปิดคู่มือ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="max-h-[82vh] overflow-y-auto bg-slate-100 p-4 sm:p-6">
            <div className="max-w-3xl mx-auto rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <GuideBody />
            </div>
          </div>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-only">
        <GuideBody isPrint />
      </div>
    </>
  );
};
