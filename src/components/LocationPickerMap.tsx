import React, { useState, useEffect, useRef } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  Navigation,
  Crosshair,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  Loader2,
  Link2,
} from 'lucide-react';

// Neutral viewport fallback centered over Don Phut District, Saraburi (not persisted until user pins)
const DON_PHUT_VIEWPORT_CENTER = { lat: 14.595, lng: 100.595 };

export interface Coordinates {
  lat: number;
  lng: number;
}

interface LocationPickerMapProps {
  lat?: number;
  lng?: number;
  onChange?: (coords: Coordinates | null) => void;
  readOnly?: boolean;
  height?: number;
  label?: string;
  patientName?: string;
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function formatCoordinates(lat?: number, lng?: number): string {
  if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
    return '';
  }
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function parseCoordinateInput(raw: string): Coordinates | null {
  const text = raw.trim();
  if (!text) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      const parsedLat = Number(match[1]);
      const parsedLng = Number(match[2]);
      if (
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= -90 &&
        parsedLat <= 90 &&
        parsedLng >= -180 &&
        parsedLng <= 180
      ) {
        return {
          lat: Number(parsedLat.toFixed(6)),
          lng: Number(parsedLng.toFixed(6)),
        };
      }
    }
  }
  return null;
}

function MapCameraSync({
  targetLat,
  targetLng,
  zoom,
}: {
  targetLat?: number;
  targetLng?: number;
  zoom: number;
}) {
  const map = useMap();
  const lastTargetRef = useRef<string>('');

  useEffect(() => {
    if (!map || typeof targetLat !== 'number' || typeof targetLng !== 'number') return;
    const key = `${targetLat.toFixed(6)},${targetLng.toFixed(6)}`;
    if (lastTargetRef.current === key) return;
    lastTargetRef.current = key;
    map.panTo({ lat: targetLat, lng: targetLng });
    const currentZoom = map.getZoom() ?? 0;
    if (currentZoom < zoom) {
      map.setZoom(zoom);
    }
  }, [map, targetLat, targetLng, zoom]);

  return null;
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  lat,
  lng,
  onChange,
  readOnly = false,
  height = 240,
  label,
  patientName,
}) => {
  const hasCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);

  const apiLoadingStatus = useApiLoadingStatus();
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const [latInput, setLatInput] = useState(hasCoords ? lat.toFixed(6) : '');
  const [lngInput, setLngInput] = useState(hasCoords ? lng.toFixed(6) : '');
  const [pasteInput, setPasteInput] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string>('');
  const [geoError, setGeoError] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (hasCoords) {
      setLatInput(lat.toFixed(6));
      setLngInput(lng.toFixed(6));
    } else {
      setLatInput('');
      setLngInput('');
    }
  }, [hasCoords, lat, lng]);

  const emitCoords = (nextLat: number, nextLng: number) => {
    if (!onChange || readOnly) return;
    onChange({
      lat: Number(nextLat.toFixed(6)),
      lng: Number(nextLng.toFixed(6)),
    });
  };

  const handleUseCurrentLocation = () => {
    if (readOnly || !onChange) return;
    setGeoError('');
    setGeoStatus('');

    if (!navigator.geolocation) {
      setGeoError('เบราว์เซอร์นี้ไม่รองรับการดึงตำแหน่ง GPS');
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLoading(false);
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        const acc = Math.round(position.coords.accuracy);
        emitCoords(nextLat, nextLng);
        setGeoStatus(`ดึงพิกัด GPS สำเร็จ (ความแม่นยำ ±${acc} เมตร)`);
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง กรุณาเปิดสิทธิ์ Location หรือแตะปักหมุดบนแผนที่');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('หมดเวลาค้นหาสัญญาณ GPS กรุณาลองใหม่หรือแตะเลือกบนแผนที่');
        } else {
          setGeoError('ไม่สามารถดึงพิกัดปัจจุบันได้ กรุณาแตะปักหมุดบนแผนที่หรือกรอกพิกัดด้วยตนเอง');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleManualApply = () => {
    if (readOnly || !onChange) return;
    setGeoError('');
    const parsedLat = Number(latInput.trim());
    const parsedLng = Number(lngInput.trim());
    if (
      !latInput.trim() ||
      !lngInput.trim() ||
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setGeoError('กรุณากรอกละติจูด (-90 ถึง 90) และลองจิจูด (-180 ถึง 180) ให้ถูกต้อง');
      return;
    }
    emitCoords(parsedLat, parsedLng);
    setGeoStatus('อัปเดตหมุดพิกัดเรียบร้อยแล้ว');
  };

  const handlePasteLinkOrCoords = (value: string) => {
    setPasteInput(value);
    if (!value.trim() || readOnly || !onChange) return;
    const parsed = parseCoordinateInput(value);
    if (parsed) {
      setGeoError('');
      emitCoords(parsed.lat, parsed.lng);
      setGeoStatus('ดึงพิกัดจากข้อความ/ลิงก์ Google Maps สำเร็จ');
      setPasteInput('');
    }
  };

  const handleCopyCoords = async () => {
    if (!hasCoords) return;
    try {
      await navigator.clipboard.writeText(formatCoordinates(lat, lng));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked in iframe
    }
  };

  const handleClear = () => {
    if (readOnly || !onChange) return;
    setGeoError('');
    setGeoStatus('');
    setPasteInput('');
    onChange(null);
  };

  const mapReady =
    hasApiKey &&
    apiLoadingStatus !== APILoadingStatus.FAILED &&
    apiLoadingStatus !== APILoadingStatus.AUTH_FAILURE;

  const initialCenter = hasCoords ? { lat: lat!, lng: lng! } : DON_PHUT_VIEWPORT_CENTER;
  const initialZoom = hasCoords ? 16 : 12;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
          <span>{label || 'พิกัด GPS บ้านผู้ป่วย / ผู้ยืม'}</span>
          {hasCoords ? (
            <span className="font-mono text-[11px] text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">
              {formatCoordinates(lat, lng)}
            </span>
          ) : (
            <span className="text-[11px] font-normal text-slate-400">
              (ยังไม่ได้ปักหมุด)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasCoords && (
            <>
              <button
                type="button"
                onClick={handleCopyCoords}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700">คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>คัดลอกพิกัด</span>
                  </>
                )}
              </button>
              <a
                href={buildGoogleMapsUrl(lat!, lng!)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white px-2.5 py-1 text-[11px] font-semibold shadow-2xs transition"
              >
                <Navigation className="w-3 h-3" />
                <span>เปิดนำทาง Google Maps</span>
                <ExternalLink className="w-3 h-3 opacity-80" />
              </a>
            </>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={geoLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-60"
            >
              {geoLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{geoLoading ? 'กำลังค้นหา GPS...' : 'ใช้ตำแหน่ง GPS ปัจจุบัน'}</span>
            </button>
          )}

          {!readOnly && hasCoords && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 px-2 py-1 text-[11px] font-medium transition"
              title="ล้างพิกัด"
            >
              <Trash2 className="w-3 h-3" />
              <span>ล้าง</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback messages */}
      {geoError && (
        <div className="flex items-start gap-1.5 rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{geoError}</span>
        </div>
      )}
      {geoStatus && !geoError && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] text-emerald-800">
          {geoStatus}
        </div>
      )}

      {/* Interactive Google Map */}
      {mapReady ? (
        <div
          className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative"
          style={{ height: `${height}px` }}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={initialCenter}
            defaultZoom={initialZoom}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={true}
            fullscreenControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
            onClick={(ev) => {
              if (readOnly || !ev.detail.latLng) return;
              setGeoError('');
              emitCoords(ev.detail.latLng.lat, ev.detail.latLng.lng);
              setGeoStatus('ปักหมุดพิกัดบนแผนที่แล้ว (ลากหมุดเพื่อปรับตำแหน่งได้)');
            }}
          >
            <MapCameraSync targetLat={lat} targetLng={lng} zoom={16} />
            {hasCoords && (
              <AdvancedMarker
                position={{ lat: lat!, lng: lng! }}
                draggable={!readOnly}
                title={patientName ? `บ้านผู้ป่วย: ${patientName}` : 'พิกัดบ้านผู้ป่วย/ผู้ยืม'}
                onDragEnd={(ev) => {
                  if (readOnly || !ev.latLng) return;
                  setGeoError('');
                  emitCoords(ev.latLng.lat(), ev.latLng.lng());
                  setGeoStatus('ปรับตำแหน่งหมุดพิกัดเรียบร้อยแล้ว');
                }}
              >
                <Pin background="#0d9488" borderColor="#115e59" glyphColor="#ffffff" scale={1.15} />
              </AdvancedMarker>
            )}
          </GoogleMap>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-center text-[11px] text-slate-500">
          แผนที่โต้ตอบไม่สามารถโหลดได้ชั่วคราว คุณยังสามารถใช้ปุ่ม <strong>ใช้ตำแหน่ง GPS ปัจจุบัน</strong> หรือกรอก/วางพิกัดด้านล่างได้ตามปกติ
        </div>
      )}

      {/* Manual Coordinate Inputs & Link Parser (Edit mode) */}
      {!readOnly && (
        <div className="space-y-2 pt-0.5">
          <p className="text-[11px] text-slate-500">
            คลิกบนแผนที่เพื่อปักหมุด ลากหมุดเพื่อปรับตำแหน่ง หรือวางลิงก์จาก Google Maps / กรอกพิกัดโดยตรง:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <div className="sm:col-span-5 relative">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="วางลิงก์ Google Maps หรือ 14.5951, 100.5952"
                value={pasteInput}
                onChange={(e) => handlePasteLinkOrCoords(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-[11px] focus:border-teal-500 focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                inputMode="decimal"
                placeholder="ละติจูด (Lat)"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-mono focus:border-teal-500 focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                inputMode="decimal"
                placeholder="ลองจิจูด (Lng)"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-mono focus:border-teal-500 focus:outline-hidden"
              />
            </div>
            <div className="sm:col-span-1">
              <button
                type="button"
                onClick={handleManualApply}
                className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 py-1.5 text-[11px] font-semibold transition"
              >
                ตั้งค่า
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
