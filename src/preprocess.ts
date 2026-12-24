import sharp from "sharp";

export async function preprocessPhoto(image: Buffer): Promise<Buffer> {
  if (image.length < 32) return image;
  try {
    const oriented = await sharp(image, { failOn: "none" }).rotate().png().toBuffer();
    const deskewed = await deskewPhoto(oriented);
    const meta = await sharp(deskewed, { failOn: "none" }).metadata();
    const width = meta.width ?? 0;
    const targetWidth = width > 0 && width < 1400 ? 1400 : width > 2200 ? 2200 : width;
    let pipeline = sharp(deskewed, { failOn: "none" }).flatten({ background: "#ffffff" }).greyscale().normalize().sharpen();
    if (targetWidth && targetWidth !== width) {
      pipeline = pipeline.resize({ width: targetWidth, withoutEnlargement: false });
    }
    return await pipeline.png().toBuffer();
  } catch {
    return image;
  }
}

async function deskewPhoto(image: Buffer): Promise<Buffer> {
  const preview = sharp(image, { failOn: "none" }).greyscale().resize({ width: 720, withoutEnlargement: true });
  let bestAngle = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let angle = -12; angle <= 12; angle += 0.5) {
    const { data, info } = await preview
      .clone()
      .rotate(angle, { background: "#ffffff" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const score = horizontalSharpness(data, info.width, info.height);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }
  if (Math.abs(bestAngle) < 0.4) return image;
  return sharp(image, { failOn: "none" }).rotate(bestAngle, { background: "#ffffff" }).png().toBuffer();
}

function horizontalSharpness(data: Buffer, width: number, height: number): number {
  const rows = new Float64Array(height);
  for (let y = 0; y < height; y += 1) {
    let ink = 0;
    const offset = y * width;
    for (let x = 0; x < width; x += 1) {
      if ((data[offset + x] ?? 255) < 160) ink += 1;
    }
    rows[y] = ink;
  }
  let score = 0;
  for (let y = 1; y < height; y += 1) {
    const delta = rows[y]! - rows[y - 1]!;
    score += delta * delta;
  }
  return score;
}
