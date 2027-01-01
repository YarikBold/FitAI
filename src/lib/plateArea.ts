// Coarse foreground, not a scale reading. Only the server can decide whether
// the view, dish and contents allow the use of this signal.
export function plateArea(pixels: Uint8ClampedArray, w: number, h: number) {
  const short = Math.min(w, h);
  if (short < 80 || pixels.length !== w * h * 4) return;
  const light = new Uint8Array(w * h);
  const colored = new Uint8Array(w * h);
  let neutral = 0;
  for (let i = 0; i < light.length; i++) {
    const r = pixels[4 * i],
      g = pixels[4 * i + 1],
      b = pixels[4 * i + 2];
    const value = Math.max(r, g, b);
    const chroma = value - Math.min(r, g, b);
    light[i] = value;
    if (value > 90 && chroma < 0.13 * value) neutral++;
    if (
      Math.max(r, g) - b >= Math.max(15, 0.15 * value) ||
      (value > 50 && chroma > Math.max(26, 0.28 * value))
    )
      colored[i] = 1;
  }
  if (neutral < w * h * 0.3) return;
  // Exclude the image edges and smooth coloured surfaces. The neighbourhood
  // spans 5 pixels at the fixed 160px thumbnail resolution.
  let area = 0;
  for (let y = Math.ceil(0.04 * h); y < 0.96 * h; y++) {
    for (let x = Math.ceil(0.05 * w); x < 0.95 * w; x++) {
      if (!colored[y * w + x]) continue;
      let low = 255,
        high = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const v = light[(y + dy) * w + x + dx];
          low = Math.min(low, v);
          high = Math.max(high, v);
        }
      }
      if (high - low > 20) area++;
    }
  }
  const fraction = area / (short * short);
  if (fraction >= 0.025 && fraction <= 0.85) return fraction;
}

export async function measurePlate(body: unknown) {
  const input = body as { imagesBase64?: string[]; userNotes?: string };
  if (input?.userNotes || input?.imagesBase64?.length !== 1) return body;
  const src = input.imagesBase64[0];
  if (!src?.startsWith('data:image/')) return body;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = 160 / Math.max(img.naturalWidth, img.naturalHeight);
    if (scale > 1) return body;
    const canvas = document.createElement('canvas');
    const w = (canvas.width = Math.round(img.naturalWidth * scale));
    const h = (canvas.height = Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return body;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return { ...input, plateArea: plateArea(ctx.getImageData(0, 0, w, h).data, w, h) };
  } catch {
    return body;
  }
}
