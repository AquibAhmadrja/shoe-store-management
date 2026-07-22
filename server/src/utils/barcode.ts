import bwipjs from "bwip-js";

/**
 * Generates a Code 128 barcode PNG buffer for the given text.
 * Used both for label printing and for internally-generated barcodes
 * when a product has no manufacturer barcode.
 */
export async function generateBarcodePng(text: string): Promise<Buffer> {
  return bwipjs.toBuffer({
    bcid: "code128",
    text,
    scale: 3,
    height: 12,
    includetext: true,
    textxalign: "center",
  });
}

/**
 * Generates an internal barcode value when no manufacturer barcode exists.
 * Format: INT-<timestamp base36>-<random 4 chars>
 */
export function generateInternalBarcodeValue(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INT-${ts}-${rand}`;
}
