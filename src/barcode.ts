import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from "@zxing/library";
import sharp from "sharp";
import { parseBottle } from "./bottle.ts";
import { namesMatch } from "./aliases.ts";
import { lookupSampleCode, type SampleProduct } from "./ndc.ts";
import { lookupNdcProduct } from "./rxnorm.ts";
import { dosesEqual } from "./normalize.ts";
import { readPhoto } from "./ocr.ts";

export type BottlePhotoRead = {
  barcode: string | null;
  product: SampleProduct | null;
  ocrText: string;
  bottleText: string;
  conflict: boolean;
  detail: string;
};

export async function decodeBarcode(image: Buffer): Promise<string | null> {
  try {
    const { data, info } = await sharp(image, { failOn: "none" })
      .flatten({ background: "#ffffff" })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const reader = new MultiFormatReader();
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.EAN_13,
      BarcodeFormat.UPC_A,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    reader.setHints(hints);
    const source = new RGBLuminanceSource(new Uint8ClampedArray(data), info.width, info.height);
    return reader.decode(new BinaryBitmap(new HybridBinarizer(source))).getText();
  } catch {
    return null;
  }
}

export async function readBottlePhoto(image: Buffer): Promise<BottlePhotoRead> {
  const barcode = await decodeBarcode(image);
  const sample = barcode ? lookupSampleCode(barcode) : null;
  const lookedUp = !sample && barcode ? await lookupNdcProduct(barcode) : null;
  const product = sample ?? (lookedUp ? { code: barcode ?? "", ...lookedUp } : null);
  const photo = await readPhoto(image);
  const ocrText = photo.text.replace(/\s+/g, " ").trim();
  const ocrBottle = parseBottle(ocrText);

  if (product && !("unreadable" in ocrBottle) && ocrBottle.dose) {
    const nameAgrees = namesMatch(ocrBottle.name, product.name);
    const doseAgrees = dosesEqual(ocrBottle.dose, parseStrength(product.strength));
    if (!nameAgrees || !doseAgrees) {
      return {
        barcode,
        product,
        ocrText,
        bottleText: "",
        conflict: true,
        detail: `The barcode names ${product.name} ${product.strength}. The printed label reads ${ocrBottle.name}${ocrBottle.dose ? ` ${ocrBottle.dose.raw}` : ""}. The two readings disagree. No dose was chosen.`,
      };
    }
  }

  if (product) {
    return {
      barcode,
      product,
      ocrText,
      bottleText: product.bottleText,
      conflict: false,
      detail: sample
        ? `The sample barcode identifies ${product.name} ${product.strength}. The sheet still owns the prescribed dose.`
        : `The barcode identifies ${product.name} ${product.strength} from the public drug directory. The sheet still owns the prescribed dose.`,
    };
  }

  if (ocrText) {
    return {
      barcode,
      product: null,
      ocrText,
      bottleText: ocrText,
      conflict: false,
      detail: barcode
        ? "The barcode was read, but no product name was confirmed. The printed label was used."
        : "The bottle photo was read with OCR.",
    };
  }

  return {
    barcode,
    product: null,
    ocrText,
    bottleText: "",
    conflict: false,
    detail: "The bottle photo had no readable barcode or label text.",
  };
}

function parseStrength(strength: string): { value: number; unit: "mg" | "mcg" | "g" | "ml" | "unit" | "%" | "puff" } {
  const match = strength.match(/^(\d+(?:\.\d+)?)(%|\s+(mg|mcg|g|ml|unit|puff|puffs))$/);
  if (!match) return { value: 0, unit: "mg" };
  if (match[2] === "%") return { value: Number(match[1]), unit: "%" };
  const unit = match[3] === "puffs" ? "puff" : match[3];
  return { value: Number(match[1]), unit: unit as "mg" | "mcg" | "g" | "ml" | "unit" | "puff" };
}
