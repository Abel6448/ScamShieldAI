export const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 30_000_000;

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export interface OcrProgress {
  status: string;
  progress: number;
}

export function getScreenshotFileError(file: Pick<File, "type" | "size">): string | null {
  if (!IMAGE_TYPES.has(file.type.toLowerCase())) {
    return "Choose a PNG, JPG, or WEBP image.";
  }
  if (file.size <= 0) return "The selected image is empty.";
  if (file.size > MAX_SCREENSHOT_BYTES) return "The image must be 10 MB or smaller.";
  return null;
}

export function hasSupportedImageSignature(type: string, bytes: Uint8Array): boolean {
  if (type === "image/png") {
    return bytes.length >= 8
      && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
      && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  }
  if (type === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return type === "image/webp"
    && bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

function readImageDimensions(bytes: Uint8Array, type: string): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (type === "image/png" && bytes.length >= 24) {
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (type === "image/webp" && bytes.length >= 30) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X") {
      const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
      return { width, height };
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      return {
        width: 1 + ((bytes[21] & 0x3f) | ((bytes[22] & 0x0f) << 6)),
        height: 1 + (((bytes[22] & 0xf0) >> 4) | (bytes[23] << 4)),
      };
    }
    if (chunk === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return {
        width: view.getUint16(26, true) & 0x3fff,
        height: view.getUint16(28, true) & 0x3fff,
      };
    }
  }
  if (type === "image/jpeg") {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (bytes[offset] === 0xff) offset += 1;
      const marker = bytes[offset];
      offset += 1;
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const segmentLength = view.getUint16(offset);
      if (segmentLength < 2 || offset + segmentLength > bytes.length) break;
      if (
        marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3
        || marker === 0xc5 || marker === 0xc6 || marker === 0xc7
        || marker === 0xc9 || marker === 0xca || marker === 0xcb
        || marker === 0xcd || marker === 0xce || marker === 0xcf
      ) {
        if (segmentLength < 8) return null;
        return { height: view.getUint16(offset + 3), width: view.getUint16(offset + 5) };
      }
      offset += segmentLength;
    }
  }
  return null;
}

export async function validateScreenshotFile(file: File): Promise<void> {
  const fileError = getScreenshotFileError(file);
  if (fileError) throw new Error(fileError);

  const header = new Uint8Array(await file.slice(0, Math.min(file.size, 65_536)).arrayBuffer());
  if (!hasSupportedImageSignature(file.type.toLowerCase(), header)) {
    throw new Error("The file contents do not match a supported image format.");
  }

  const dimensions = readImageDimensions(header, file.type.toLowerCase());
  if (dimensions && (
    dimensions.width <= 0
    || dimensions.height <= 0
    || dimensions.width * dimensions.height > MAX_IMAGE_PIXELS
  )) {
    throw new Error("The image dimensions are invalid or too large to analyze.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("The selected file is not a readable image.");
  }
  try {
    if (
      bitmap.width <= 0
      || bitmap.height <= 0
      || bitmap.width * bitmap.height > MAX_IMAGE_PIXELS
    ) {
      throw new Error("The image dimensions are invalid or too large to analyze.");
    }
  } finally {
    bitmap.close();
  }
}

export async function extractTextFromScreenshot(
  file: File,
  onProgress: (progress: OcrProgress) => void,
  signal?: AbortSignal,
): Promise<string> {
  const { createWorker, OEM } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let terminated = false;
  const terminateWorker = () => {
    if (!worker || terminated) return;
    terminated = true;
    void worker.terminate().catch((error: unknown) => {
      console.error("[screenshot-ocr] Could not stop the OCR worker.", {
        errorName: error instanceof Error ? error.name : "unknown",
      });
    });
  };
  const abortOcr = () => terminateWorker();
  signal?.addEventListener("abort", abortOcr, { once: true });

  try {
    worker = await createWorker("eng", OEM.LSTM_ONLY, {
      logger: ({ status, progress }) => onProgress({ status, progress }),
    });
    if (signal?.aborted) throw new DOMException("Screenshot text extraction was cancelled.", "AbortError");
    const result = await worker.recognize(file);
    if (signal?.aborted) throw new DOMException("Screenshot text extraction was cancelled.", "AbortError");
    return result.data.text.trim();
  } finally {
    signal?.removeEventListener("abort", abortOcr);
    if (worker && !terminated) {
      try {
        await worker.terminate();
      } catch (error) {
        console.error("[screenshot-ocr] Could not stop the OCR worker.", {
          errorName: error instanceof Error ? error.name : "unknown",
        });
      }
    }
  }
}
