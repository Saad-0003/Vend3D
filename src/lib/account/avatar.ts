/**
 * Client-side avatar intake rules (mirrored by the server action).
 *
 * The browser only accepts a small raster source and rewrites it to a
 * centre-cropped 512×512 PNG on a canvas before upload: that strips EXIF and
 * normalises the payload, and it is why SVG never needs to be accepted
 * (scriptable, and excluded by `decodeDataUrl`).
 */

export const AVATAR_MAX_SOURCE_BYTES = 2 * 1024 * 1024;
export const AVATAR_ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const AVATAR_DIMENSION = 512;
export const AVATAR_FILE_ERROR = "Upload failed: PNG, JPG or WebP under 2 MB only.";
export const AVATAR_READ_ERROR = "Upload failed: we couldn't read that image. Try a PNG, JPG or WebP.";

export function avatarFileError(file: Pick<File, "type" | "size">): string | null {
  if (!(AVATAR_ACCEPTED_TYPES as readonly string[]).includes(file.type)) return AVATAR_FILE_ERROR;
  if (file.size <= 0 || file.size > AVATAR_MAX_SOURCE_BYTES) return AVATAR_FILE_ERROR;
  return null;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("READ_FAILED"));
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("DECODE_FAILED"));
    image.src = src;
  });
}

/** Reads `file`, centre-crops it to a square and returns a 512×512 PNG data URL. */
export async function rasterizeAvatar(file: File, size = AVATAR_DIMENSION): Promise<string> {
  const source = await readAsDataUrl(file);
  const image = await loadImage(source);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error("EMPTY_IMAGE");

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("NO_CANVAS");

  const side = Math.min(width, height);
  const sx = (width - side) / 2;
  const sy = (height - side) / 2;
  context.drawImage(image, sx, sy, side, side, 0, 0, size, size);

  const dataUrl = canvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png;base64,")) throw new Error("ENCODE_FAILED");
  return dataUrl;
}
