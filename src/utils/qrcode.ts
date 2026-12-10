import QRCode from 'qrcode';
import { MedicalEquipment } from '../types';

/**
 * Build deep-link URL encoded inside each equipment QR code.
 * Contains only non-sensitive equipment identifiers (PDPA safe).
 */
export function getEquipmentQrUrl(equipment: MedicalEquipment): string {
  if (typeof window === 'undefined') {
    return `?equipId=${encodeURIComponent(equipment.id)}&code=${encodeURIComponent(equipment.code)}`;
  }
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    equipId: equipment.id,
    code: equipment.code,
  });
  return `${baseUrl}?${params.toString()}`;
}

/**
 * Parse a scanned QR payload (either full deep-link URL or plain asset code/ID).
 */
export function parseEquipmentLookupFromScan(rawValue: string): {
  equipId?: string;
  code?: string;
  raw: string;
} {
  const trimmed = rawValue.trim();
  if (!trimmed) return { raw: '' };

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.includes('?')) {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(trimmed, 'https://placeholder.local');
      const equipId = url.searchParams.get('equipId') || undefined;
      const code = url.searchParams.get('code') || undefined;
      if (equipId || code) {
        return { equipId, code, raw: trimmed };
      }
    }
  } catch {
    // Fall back to raw code matching
  }

  return {
    code: trimmed,
    equipId: trimmed,
    raw: trimmed,
  };
}

/**
 * Generate a crisp QR code Data URL for screen preview or print layouts.
 */
export async function generateQrDataUrl(text: string, width = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

/**
 * Wrap Thai/mixed text cleanly onto canvas lines.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const testLine = current + ch;
    if (ctx.measureText(testLine).width > maxWidth && current.length > 0) {
      lines.push(current.trim());
      current = ch;
      if (lines.length === maxLines) {
        break;
      }
    } else {
      current = testLine;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current.trim());
  } else if (lines.length === maxLines && current.length > 0) {
    const lastIdx = lines.length - 1;
    let lastLine = lines[lastIdx];
    while (ctx.measureText(`${lastLine}...`).width > maxWidth && lastLine.length > 0) {
      lastLine = lastLine.slice(0, -1);
    }
    lines[lastIdx] = `${lastLine}...`;
  }

  return lines;
}

/**
 * Render a complete downloadable PNG sticker image with:
 * - Header: ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด
 * - High-res QR code
 * - Asset Code, Equipment Name, and Storage Location underneath
 */
export async function renderEquipmentStickerPng(equipment: MedicalEquipment): Promise<string> {
  const width = 640;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ไม่สามารถสร้าง Canvas สำหรับดาวน์โหลดได้');
  }

  // White card background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer hairline border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  // Top header band
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(12, 12, width - 24, 78);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Prompt, Sarabun, sans-serif';
  ctx.fillText('ศูนย์บริการยืม-คืนอุปกรณ์ อ.ดอนพุด', width / 2, 52);

  ctx.fillStyle = '#ccfbf1';
  ctx.font = '16px Sarabun, sans-serif';
  ctx.fillText('สแกน QR เพื่อดูสถานะ · ยืม · ส่งมอบ · รับคืน', width / 2, 77);

  // Generate QR code onto temporary canvas
  const qrSize = 400;
  const qrUrl = getEquipmentQrUrl(equipment);
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrUrl, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const qrX = (width - qrSize) / 2;
  const qrY = 116;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Divider line below QR
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 540);
  ctx.lineTo(width - 48, 540);
  ctx.stroke();

  // 1. Asset Code
  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(equipment.code, width / 2, 588);

  // 2. Equipment Name (up to 2 lines)
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px Prompt, Sarabun, sans-serif';
  const nameLines = wrapCanvasText(ctx, equipment.name, width - 96, 2);
  nameLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, 634 + index * 34);
  });

  // 3. Storage Location
  const locationY = nameLines.length > 1 ? 718 : 692;
  ctx.fillStyle = '#475569';
  ctx.font = '20px Sarabun, sans-serif';
  ctx.fillText(`สถานที่จัดเก็บ: ${equipment.location}`, width / 2, locationY);

  // Footer micro-note
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px Sarabun, sans-serif';
  ctx.fillText(`หมวด: ${equipment.category}`, width / 2, 764);

  return canvas.toDataURL('image/png');
}
