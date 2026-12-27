import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three';

export type GlassPhoneScreenContent = {
  title: string;
  metric: string;
  subtitle: string;
  accentColor: string;
};

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function textLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(last).width > maxWidth) last = `${last.slice(0, -2)}…`;
    lines[lines.length - 1] = last;
  }
  return lines;
}

/** Local canvas artwork avoids web fonts and external assets in headless renders. */
export function createGlassPhoneScreen(content: GlassPhoneScreenContent, image?: CanvasImageSource) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create the phone screen canvas.');
  const { width, height } = canvas;
  roundedRect(ctx, 0, 0, width, height, 72);
  ctx.clip();

  if (image instanceof HTMLImageElement && image.naturalWidth && image.naturalHeight) {
    const factor = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * factor;
    const h = image.naturalHeight * factor;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  } else {
    const background = ctx.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, '#10283c');
    background.addColorStop(0.55, '#0b1525');
    background.addColorStop(1, '#163847');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(500, 160, 10, 500, 160, 480);
    glow.addColorStop(0, 'rgba(118, 214, 221, 0.28)');
    glow.addColorStop(1, 'rgba(118, 214, 221, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '600 25px Arial, sans-serif';
    ctx.fillText('9:41', 55, 65);
    ctx.textAlign = 'right';
    ctx.fillText('●  ▮', width - 55, 65);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundedRect(ctx, 40, 160, 560, 750, 48);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = content.accentColor;
    roundedRect(ctx, 82, 210, 76, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#c9e0e7';
    ctx.font = '600 33px Arial, sans-serif';
    textLines(ctx, content.title, 475, 2).forEach((line, index) => ctx.fillText(line, 82, 285 + index * 44));
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 86px Arial, sans-serif';
    ctx.fillText(content.metric, 82, 455, 475);
    ctx.fillStyle = '#a6bec8';
    ctx.font = '400 27px Arial, sans-serif';
    textLines(ctx, content.subtitle, 475, 3).forEach((line, index) => ctx.fillText(line, 82, 520 + index * 38));
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    roundedRect(ctx, 82, 680, 476, 18, 9);
    ctx.fill();
    ctx.fillStyle = content.accentColor;
    roundedRect(ctx, 82, 680, 340, 18, 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundedRect(ctx, 40, 952, 560, 150, 42);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '500 25px Arial, sans-serif';
    ctx.fillText('OVERVIEW', 82, 1015);
    ctx.fillStyle = content.accentColor;
    ctx.fillRect(82, 1040, 180, 5);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
