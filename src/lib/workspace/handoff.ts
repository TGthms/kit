import type { ToolId } from "@/lib/tools/registry";
export const IMAGE_TARGETS = [
  "image-resize",
  "image-metadata",
  "image-compress",
  "image-convert",
  "images-to-pdf",
] as const satisfies readonly ToolId[];
const PDF_TARGETS = ["pdf-organize", "pdf-sign", "pdf-compress"] as const;
const AUDIO_TARGETS = ["audio-trim", "audio-convert"] as const;
export type FileTarget =
  | (typeof IMAGE_TARGETS | typeof PDF_TARGETS | typeof AUDIO_TARGETS)[number]
  | "video-extract-audio";

export function destinations(files: readonly Blob[]): readonly FileTarget[] {
  if (!files.length || files.length > 100 || files.reduce((sum, f) => sum + f.size, 0) > HANDOFF_BYTES)
    return [];
  if (files.every((f) => f.type.startsWith("image/"))) return IMAGE_TARGETS;
  if (files.every((f) => f.type === "application/pdf"))
    return files.length === 1 ? PDF_TARGETS : ["pdf-compress"];
  if (files.every((f) => f.type.startsWith("audio/")))
    return files.length === 1 ? AUDIO_TARGETS : ["audio-convert"];
  if (files.length === 1 && files[0].type.startsWith("video/")) return ["video-extract-audio"];
  return [];
}
export const HANDOFF_BYTES = 80 * 1024 * 1024;
const TTL = 5 * 60 * 1000;
let held: { target: FileTarget; files: File[]; expires: number } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
export function clearHandoff() {
  held = null;
  clearTimeout(timer);
}
export function stageHandoff(target: FileTarget, files: File[], now = Date.now()): boolean {
  clearHandoff();
  if (!destinations(files).includes(target)) return false;
  held = { target, files: [...files], expires: now + TTL };
  timer = setTimeout(clearHandoff, TTL);
  return true;
}
/** One consumer, only on the intended tool, with a bounded memory lifetime.
 * Nothing is written to disk, an address, history or an external service. */
export function takeHandoff(target: FileTarget, now = Date.now()): File[] | null {
  if (!held) return null;
  if (now >= held.expires) {
    clearHandoff();
    return null;
  }
  if (held.target !== target) return null;
  const files = held.files;
  clearHandoff();
  return files;
}
