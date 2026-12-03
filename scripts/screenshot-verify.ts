import {
  getScreenshotFileError,
  hasSupportedImageSignature,
  MAX_SCREENSHOT_BYTES,
} from "../src/services/screenshotOcr";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const validMetadata = { type: "image/png", size: 1024 };
assert(getScreenshotFileError(validMetadata) === null, "PNG images within the size limit must be accepted");
assert(
  getScreenshotFileError({ type: "image/jpeg", size: MAX_SCREENSHOT_BYTES }) === null,
  "JPEG images at the size limit must be accepted",
);
assert(
  getScreenshotFileError({ type: "image/gif", size: 1024 }) !== null,
  "unsupported image formats must be rejected",
);
assert(
  getScreenshotFileError({ type: "image/webp", size: MAX_SCREENSHOT_BYTES + 1 }) !== null,
  "oversized images must be rejected",
);
assert(
  getScreenshotFileError({ type: "image/png", size: 0 }) !== null,
  "empty images must be rejected",
);

assert(
  hasSupportedImageSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "PNG signature must be recognized",
);
assert(
  hasSupportedImageSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff])),
  "JPEG signature must be recognized",
);
assert(
  hasSupportedImageSignature("image/webp", new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
  ])),
  "WEBP signature must be recognized",
);
assert(
  !hasSupportedImageSignature("image/png", new Uint8Array([0xff, 0xd8, 0xff])),
  "MIME types that do not match the file signature must be rejected",
);

console.log("Screenshot checks passed: image type, size, empty input, and file signatures.");
