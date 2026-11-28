/**
 * Generates the web-ready KapeWhere brand assets from the official
 * public/beta.png and public/non-beta.png artwork.
 *
 * Run with: node scripts/generate-brand-assets.mjs
 * (sharp ships with Next.js, so no extra dependency is required.)
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const BRAND = path.join(PUBLIC, "brand");
const APP = path.join(ROOT, "src", "app");

const CREAM = { r: 250, g: 247, b: 242, alpha: 1 };
const LOCKUP_WIDTH = 1200;
const MARK_CANVAS = 512;
const MARK_SIZE = 480;

// The source artwork has a fine paper grain. Quantising the smooth brand
// colours keeps the assets crisp while shrinking them for the web.
const PNG_OPTIONS = {
  compressionLevel: 9,
  palette: true,
  colors: 256,
  quality: 90,
  effort: 10,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function colorDistance(data, index, bg) {
  const dr = data[index] - bg.r;
  const dg = data[index + 1] - bg.g;
  const db = data[index + 2] - bg.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Removes the paper-cream background with a border flood fill, then softens
 * and decontaminates the anti-aliased edge so the logo sits cleanly on any
 * cream surface.
 */
async function removeBackground(inputBuffer, options = {}) {
  const { tolerance = 18, edgeRadius = 2 } = options;
  const { data, info } = await sharp(inputBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const pixelCount = width * height;

  // Reference background colour from the four corners.
  const sample = 12;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  const sampleCorner = (startX, startY) => {
    for (let y = startY; y < startY + sample; y += 1) {
      for (let x = startX; x < startX + sample; x += 1) {
        const i = (y * width + x) * 4;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        n += 1;
      }
    }
  };
  sampleCorner(0, 0);
  sampleCorner(width - sample, 0);
  sampleCorner(0, height - sample);
  sampleCorner(width - sample, height - sample);
  const bg = { r: r / n, g: g / n, b: b / n };

  const isBg = new Uint8Array(pixelCount);
  const stack = new Int32Array(pixelCount);
  let stackSize = 0;
  const toleranceSquared = tolerance * tolerance;

  const pushIfBackground = (index) => {
    if (isBg[index]) return;
    if (colorDistance(data, index * 4, bg) ** 2 > toleranceSquared) return;
    isBg[index] = 1;
    stack[stackSize++] = index;
  };

  for (let x = 0; x < width; x += 1) {
    pushIfBackground(x);
    pushIfBackground((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    pushIfBackground(y * width);
    pushIfBackground(y * width + width - 1);
  }

  while (stackSize > 0) {
    const index = stack[--stackSize];
    const x = index % width;
    const y = (index / width) | 0;
    if (x > 0) pushIfBackground(index - 1);
    if (x < width - 1) pushIfBackground(index + 1);
    if (y > 0) pushIfBackground(index - width);
    if (y < height - 1) pushIfBackground(index + width);
  }

  // Mark pixels touching the background so their alpha can be softened.
  const isEdge = new Uint8Array(pixelCount);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      if (isBg[index]) continue;
      let touchesBackground = false;
      for (let dy = -1; dy <= 1 && !touchesBackground; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (isBg[index + dy * width + dx]) {
            touchesBackground = true;
            break;
          }
        }
      }
      if (touchesBackground) isEdge[index] = 1;
    }
  }

  const output = Buffer.alloc(pixelCount * 4);
  for (let index = 0; index < pixelCount; index += 1) {
    const offset = index * 4;
    if (isBg[index]) {
      output[offset] = Math.round(bg.r);
      output[offset + 1] = Math.round(bg.g);
      output[offset + 2] = Math.round(bg.b);
      output[offset + 3] = 0;
      continue;
    }

    if (!isEdge[index]) {
      output[offset] = data[offset];
      output[offset + 1] = data[offset + 1];
      output[offset + 2] = data[offset + 2];
      output[offset + 3] = 255;
      continue;
    }

    // Estimate the un-blended foreground colour from nearby solid pixels.
    const x = index % width;
    const y = (index / width) | 0;
    let fr = 0;
    let fg = 0;
    let fb = 0;
    let fn = 0;
    for (let dy = -edgeRadius; dy <= edgeRadius; dy += 1) {
      const ny = y + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -edgeRadius; dx <= edgeRadius; dx += 1) {
        const nx = x + dx;
        if (nx < 0 || nx >= width) continue;
        const neighbor = ny * width + nx;
        if (isBg[neighbor] || isEdge[neighbor]) continue;
        const neighborOffset = neighbor * 4;
        fr += data[neighborOffset];
        fg += data[neighborOffset + 1];
        fb += data[neighborOffset + 2];
        fn += 1;
      }
    }

    if (fn === 0) {
      // Thin strokes (for example the BETA badge) keep their original colour.
      output[offset] = data[offset];
      output[offset + 1] = data[offset + 1];
      output[offset + 2] = data[offset + 2];
      output[offset + 3] = 255;
      continue;
    }

    fr /= fn;
    fg /= fn;
    fb /= fn;
    const blendedDistance = colorDistance(data, offset, bg);
    const foregroundDistance = Math.sqrt(
      (fr - bg.r) ** 2 + (fg - bg.g) ** 2 + (fb - bg.b) ** 2,
    );
    const alpha =
      foregroundDistance < 1
        ? 1
        : clamp(blendedDistance / foregroundDistance, 0, 1);

    output[offset] = Math.round(fr);
    output[offset + 1] = Math.round(fg);
    output[offset + 2] = Math.round(fb);
    output[offset + 3] = Math.round(alpha * 255);
  }

  return { data: output, width, height };
}

function findContentBounds(data, width, height) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] <= 8) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

async function createLockup(inputPath, outputPath, options = {}) {
  const { crop } = options;
  let pipeline = sharp(inputPath);
  if (crop) pipeline = pipeline.extract(crop);
  const cropped = await pipeline.png().toBuffer();
  const processed = await removeBackground(cropped);
  const bounds = findContentBounds(processed.data, processed.width, processed.height);

  const trimmed = await sharp(processed.data, {
    raw: { width: processed.width, height: processed.height, channels: 4 },
  })
    .extract(bounds)
    .resize({ width: LOCKUP_WIDTH, withoutEnlargement: true, kernel: "lanczos3" })
    .png(PNG_OPTIONS)
    .toBuffer();

  await fs.writeFile(outputPath, trimmed);
  const meta = await sharp(trimmed).metadata();
  return { buffer: trimmed, width: meta.width, height: meta.height };
}

async function createMark(inputPath, crop) {
  const cropped = await sharp(inputPath).extract(crop).png().toBuffer();
  const processed = await removeBackground(cropped, { edgeRadius: 3 });
  const bounds = findContentBounds(processed.data, processed.width, processed.height);
  const trimmed = await sharp(processed.data, {
    raw: { width: processed.width, height: processed.height, channels: 4 },
  })
    .extract(bounds)
    .png(PNG_OPTIONS)
    .toBuffer();
  return trimmed;
}

async function createGlyphs(markBuffer) {
  const { data, info } = await sharp(markBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const light = Buffer.alloc(width * height * 4);
  const dark = Buffer.alloc(width * height * 4);

  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    const a = data[offset + 3];
    if (a === 0) continue;

    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const isOrange = r > 120 && r - g > 40;
    const alpha = isOrange
      ? a
      : Math.round(a * clamp((luminance - 40) / 60, 0, 1));
    if (alpha === 0) continue;

    light[offset] = r;
    light[offset + 1] = g;
    light[offset + 2] = b;
    light[offset + 3] = alpha;

    if (isOrange) {
      dark[offset] = r;
      dark[offset + 1] = g;
      dark[offset + 2] = b;
    } else {
      dark[offset] = 35;
      dark[offset + 1] = 26;
      dark[offset + 2] = 18;
    }
    dark[offset + 3] = alpha;
  }

  const bounds = findContentBounds(light, width, height);
  const writeGlyph = async (buffer, outputPath) => {
    const glyph = await sharp(buffer, {
      raw: { width, height, channels: 4 },
    })
      .extract(bounds)
      .resize({ width: 256, withoutEnlargement: true, kernel: "lanczos3" })
      .png(PNG_OPTIONS)
      .toBuffer();
    await fs.writeFile(outputPath, glyph);
    return glyph;
  };

  const lightGlyph = await writeGlyph(
    light,
    path.join(BRAND, "kapewhere-glyph.png"),
  );
  const darkGlyph = await writeGlyph(
    dark,
    path.join(BRAND, "kapewhere-glyph-dark.png"),
  );
  return { light: lightGlyph, dark: darkGlyph };
}

async function squareCanvas(markBuffer, canvasSize, markSize, background) {
  const mark = await sharp(markBuffer)
    .resize({ width: markSize, height: markSize, fit: "inside", kernel: "lanczos3" })
    .png(PNG_OPTIONS)
    .toBuffer();
  const meta = await sharp(mark).metadata();
  const canvas = sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });
  return canvas
    .composite([
      {
        input: mark,
        left: Math.round((canvasSize - meta.width) / 2),
        top: Math.round((canvasSize - meta.height) / 2),
      },
    ])
    .png(PNG_OPTIONS)
    .toBuffer();
}

function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = Buffer.alloc(images.length * 16);
  let offset = 6 + images.length * 16;
  images.forEach(({ size, buffer }, index) => {
    const entry = index * 16;
    entries.writeUInt8(size >= 256 ? 0 : size, entry);
    entries.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    entries.writeUInt8(0, entry + 2);
    entries.writeUInt8(0, entry + 3);
    entries.writeUInt16LE(1, entry + 4);
    entries.writeUInt16LE(32, entry + 6);
    entries.writeUInt32LE(buffer.length, entry + 8);
    entries.writeUInt32LE(offset, entry + 12);
    offset += buffer.length;
  });

  return Buffer.concat([header, entries, ...images.map((image) => image.buffer)]);
}

async function main() {
  await fs.mkdir(BRAND, { recursive: true });

  const betaPath = path.join(PUBLIC, "beta.png");
  const nonBetaPath = path.join(PUBLIC, "non-beta.png");

  console.log("Generating lockups…");
  const logo = await createLockup(
    nonBetaPath,
    path.join(BRAND, "kapewhere-logo.png"),
  );
  const betaLogo = await createLockup(
    betaPath,
    path.join(BRAND, "kapewhere-logo-beta.png"),
  );

  console.log("Generating mark…");
  // Mark artwork occupies the left square of the official lockups.
  const markBuffer = await createMark(nonBetaPath, {
    left: 170,
    top: 752,
    width: 465,
    height: 470,
  });
  const markMeta = await sharp(markBuffer).metadata();
  await fs.writeFile(path.join(BRAND, "kapewhere-mark.png"), markBuffer);

  console.log("Generating glyph…");
  const glyphs = await createGlyphs(markBuffer);
  const glyphMeta = await sharp(glyphs.light).metadata();

  console.log("Generating favicons…");
  const icon512 = await squareCanvas(markBuffer, MARK_CANVAS, MARK_SIZE);
  await fs.writeFile(path.join(APP, "icon.png"), icon512);
  await fs.writeFile(path.join(BRAND, "kapewhere-icon.png"), icon512);

  const appleIcon = await squareCanvas(markBuffer, 180, 150, CREAM);
  await fs.writeFile(path.join(APP, "apple-icon.png"), appleIcon);

  const icoSizes = [16, 32, 48, 64];
  const icoImages = await Promise.all(
    icoSizes.map(async (size) => ({
      size,
      buffer: await sharp(icon512)
        .resize(size, size, { kernel: "lanczos3" })
        .png(PNG_OPTIONS)
        .toBuffer(),
    })),
  );
  await fs.writeFile(path.join(APP, "favicon.ico"), buildIco(icoImages));

  console.log("Generating social card…");
  const ogLogoWidth = 880;
  const ogLogo = await sharp(betaLogo.buffer)
    .resize({ width: ogLogoWidth, kernel: "lanczos3" })
    .png(PNG_OPTIONS)
    .toBuffer();
  const ogLogoMeta = await sharp(ogLogo).metadata();
  const ogImage = await sharp({
    create: { width: 1200, height: 630, channels: 4, background: CREAM },
  })
    .composite([
      {
        input: ogLogo,
        left: Math.round((1200 - ogLogoMeta.width) / 2),
        top: Math.round((630 - ogLogoMeta.height) / 2),
      },
    ])
    .png(PNG_OPTIONS)
    .toBuffer();
  await fs.writeFile(path.join(APP, "opengraph-image.png"), ogImage);
  await fs.writeFile(path.join(APP, "twitter-image.png"), ogImage);

  console.log("Brand assets ready:");
  console.log(`  logo:      ${logo.width}×${logo.height}`);
  console.log(`  beta logo: ${betaLogo.width}×${betaLogo.height}`);
  console.log(`  mark:      ${markMeta.width}×${markMeta.height}`);
  console.log(`  glyph:     ${glyphMeta.width}×${glyphMeta.height}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
