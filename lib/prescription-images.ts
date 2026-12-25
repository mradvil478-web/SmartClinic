export const PRESCRIPTION_IMAGE_DEFAULTS = {
  headerImage: "/assets/prescription-entete.png",
  footerImage: "/assets/prescription-pied.png",
} as const;
export const PRESCRIPTION_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const PRESCRIPTION_IMAGE_MAX_PIXELS = 20_000_000;
export const PRESCRIPTION_IMAGE_MIMES = ["image/png", "image/jpeg", "image/webp"] as const;
export type PrescriptionImageMime = (typeof PRESCRIPTION_IMAGE_MIMES)[number];

export function prescriptionImageMime(bytes: Uint8Array): PrescriptionImageMime | undefined {
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return undefined;
}

export function prescriptionImageSourceValid(source: string): boolean {
  if (typeof source !== "string") return false;
  if (Object.values(PRESCRIPTION_IMAGE_DEFAULTS).includes(source as typeof PRESCRIPTION_IMAGE_DEFAULTS[keyof typeof PRESCRIPTION_IMAGE_DEFAULTS])) return true;
  const match = /^data:(image\/png|image\/jpeg|image\/webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
  if (!match || match[2].length % 4 !== 0) return false;
  const encoded = match[2];
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  const size = encoded.length / 4 * 3 - padding;
  if (size < 24 || size > PRESCRIPTION_IMAGE_MAX_BYTES) return false;
  try {
    const bytes = Uint8Array.from(atob(encoded.slice(0, 32)), character => character.charCodeAt(0));
    if (prescriptionImageMime(bytes) !== match[1]) return false;
    if (match[1] === "image/png") return bytes[8] === 0 && bytes[9] === 0 && bytes[10] === 0 && bytes[11] === 13 && String.fromCharCode(...bytes.slice(12, 16)) === "IHDR";
    if (match[1] === "image/jpeg") return bytes[3] >= 0xc0 && bytes[3] <= 0xfe;
    return ["VP8 ", "VP8L", "VP8X"].includes(String.fromCharCode(...bytes.slice(12, 16)));
  } catch { return false; }
}
