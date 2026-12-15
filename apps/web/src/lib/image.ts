/** Photos are stored as data URLs in localStorage, so keep them small. */
export const PHOTO_MAX_BYTES = 6 * 1024 * 1024;
export const PHOTO_SIZE = 512;

/** Validation shared by the picker and its tests; null means acceptable. */
export function imageFileError(file: { type: string; size: number } | null | undefined): string | null {
  if (!file) return "Choose an image file.";
  if (!file.type.startsWith("image/")) return "That file is not an image.";
  if (file.type === "image/svg+xml") return "SVG files are not supported; use a PNG or JPEG.";
  if (file.size > PHOTO_MAX_BYTES) return "That image is over 6MB; pick a smaller one.";
  return null;
}

/**
 * Downscales to a square-ish thumbnail and returns a data URL, so a phone photo
 * does not blow the storage quota. Keeps the aspect ratio; the card crops it.
 */
export async function photoToDataUrl(file: File, size = PHOTO_SIZE): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot resize images.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return canvas.toDataURL("image/webp", 0.82);
}
