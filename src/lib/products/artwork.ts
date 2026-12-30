import { z } from "zod";
import { sanitizeSvg, validateImageFile } from "@/lib/svg-editor/sanitize";

export async function prepareArtwork(file: File): Promise<Blob> {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const source = file.type === "image/svg+xml"
    ? new Blob([sanitizeSvg(await file.text())], { type: file.type }) : file;
  const image = new Image();
  image.src = URL.createObjectURL(source);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (png && png.size <= 2 * 1024 * 1024) return png;
      scale *= 0.75;
    }
    throw new Error("Choose a smaller image.");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

export async function uploadArtwork(file: File, owner: string) {
  const body = await prepareArtwork(file);
  const response = await fetch("/api/artwork", {
    method: "POST", headers: { "X-Vend3D-Owner": owner, "Content-Type": "image/png" }, body,
  });
  if (!response.ok) throw new Error("Artwork upload failed.");
  return z.object({ id: z.string().uuid() }).parse(await response.json()).id;
}

export async function loadArtwork(id: string, signal: AbortSignal) {
  const response = await fetch(`/api/artwork?id=${encodeURIComponent(id)}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Missing artwork");
  const { url } = z.object({ url: z.string().url() }).parse(await response.json());
  const file = await fetch(url, { signal, cache: "no-store", credentials: "omit" });
  if (!file.ok) throw new Error("Missing artwork");
  const blob = await file.blob();
  if (blob.type !== "image/png" || blob.size > 2 * 1024 * 1024) throw new Error("Invalid artwork");
  return blob;
}
