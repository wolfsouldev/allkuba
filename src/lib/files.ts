import path from "node:path";
export const uploadRoot = path.resolve(
  process.env.UPLOAD_DIR || "storage/uploads",
);
export const maxUpload = 8 * 1024 * 1024;
export function detectMime(b: Buffer) {
  if (b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
    return "image/png";
  if (b.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")))
    return "image/jpeg";
  if (b.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  if (
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  return null;
}
