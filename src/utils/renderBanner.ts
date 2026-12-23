import { LKL_ASSETS } from '../data/teams';
import type { BannerConfig, Team } from '../types';

export const BANNER_WIDTH = 3000;
export const BANNER_HEIGHT = 1000;

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
let grainCanvasCache: HTMLCanvasElement | null = null;
let scratchTintCanvas: HTMLCanvasElement | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function adjustColor(hex: string, factor: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

function mixColors(hex: string, targetHex: string, amount: number): string {
  const color = hexToRgb(hex);
  const target = hexToRgb(targetHex);
  const mix = (value: number, targetValue: number) =>
    Math.round(value + (targetValue - value) * amount);
  return `rgb(${mix(color.r, target.r)}, ${mix(color.g, target.g)}, ${mix(color.b, target.b)})`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getGrainPatternCanvas(): HTMLCanvasElement {
  if (grainCanvasCache) return grainCanvasCache;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (gctx) {
    const imgData = gctx.createImageData(size, size);
    const data = imgData.data;
    // Deterministic PRNG for consistent export grain
    let seed = 133791;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(rand() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    gctx.putImageData(imgData, 0, 0);
  }
  grainCanvasCache = c;
  return c;
}

function getTintedCanvas(w: number, h: number): HTMLCanvasElement {
  if (!scratchTintCanvas) {
    scratchTintCanvas = document.createElement('canvas');
  }
  if (scratchTintCanvas.width !== w || scratchTintCanvas.height !== h) {
    scratchTintCanvas.width = w;
    scratchTintCanvas.height = h;
  }
  return scratchTintCanvas;
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  alpha = 1
) {
  const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawCitySkyline(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement,
  cityIndex: number,
  accent: string,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  opacity: number,
  isLight: boolean
) {
  if (cityIndex < 0 || opacity <= 0.001) return;
  const sliceCount = 10;
  const sw = sprite.naturalWidth / sliceCount;
  const sh = sprite.naturalHeight;
  const sx = cityIndex * sw;

  const offW = Math.max(1, Math.round(destW * 0.5));
  const offH = Math.max(1, Math.round(destH * 0.5));
  const off = getTintedCanvas(offW, offH);
  const octx = off.getContext('2d');
  if (!octx) return;

  octx.clearRect(0, 0, offW, offH);
  // Fit width & bias slightly toward upper-center landmark
  const imgRatio = sw / sh;
  const targetRatio = offW / offH;
  let cropX = sx;
  let cropY = 0;
  let cropW = sw;
  let cropH = sh;
  if (imgRatio < targetRatio) {
    cropH = sw / targetRatio;
    cropY = Math.max(0, (sh - cropH) * 0.34);
  } else {
    cropW = sh * targetRatio;
    cropX = sx + (sw - cropW) / 2;
  }

  octx.globalCompositeOperation = 'source-over';
  octx.filter = isLight ? 'grayscale(1) contrast(1.1) brightness(1.05)' : 'grayscale(1) contrast(1.22) brightness(0.92)';
  octx.drawImage(sprite, cropX, cropY, cropW, cropH, 0, 0, offW, offH);
  octx.filter = 'none';

  // Tint with team ink color using overlay/color blend
  octx.globalCompositeOperation = isLight ? 'multiply' : 'overlay';
  octx.fillStyle = isLight ? rgba(accent, 0.55) : accent;
  octx.fillRect(0, 0, offW, offH);
  octx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(off, destX, destY, destW, destH);
  ctx.restore();
}

function drawTintedSvg(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 1
) {
  const tw = Math.max(1, Math.round(w));
  const th = Math.max(1, Math.round(h));
  const c = getTintedCanvas(tw, th);
  const cctx = c.getContext('2d');
  if (!cctx) return;

  cctx.clearRect(0, 0, tw, th);
  cctx.globalCompositeOperation = 'source-over';
  cctx.drawImage(img, 0, 0, tw, th);
  cctx.globalCompositeOperation = 'source-in';
  cctx.fillStyle = color;
  cctx.fillRect(0, 0, tw, th);
  cctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, x, y, w, h);
  ctx.restore();
}

function drawGrain(ctx: CanvasRenderingContext2D, alpha: number, mode: GlobalCompositeOperation = 'overlay') {
  if (alpha <= 0) return;
  const grain = getGrainPatternCanvas();
  const pattern = ctx.createPattern(grain, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = mode;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  ctx.restore();
}

function drawSubtleGrid(ctx: CanvasRenderingContext2D, color: string, step = 100) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = step; x < BANNER_WIDTH; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, BANNER_HEIGHT);
  }
  for (let y = step; y < BANNER_HEIGHT; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(BANNER_WIDTH, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawScanlines(ctx: CanvasRenderingContext2D, color: string, gap = 8) {
  ctx.save();
  ctx.fillStyle = color;
  for (let y = 0; y < BANNER_HEIGHT; y += gap) {
    ctx.fillRect(0, y, BANNER_WIDTH, 2);
  }
  ctx.restore();
}

function drawDiagonalRibbons(
  ctx: CanvasRenderingContext2D,
  accent: string,
  isLight: boolean,
  strong = false
) {
  ctx.save();
  const alphaMain = isLight ? (strong ? 0.16 : 0.11) : strong ? 0.24 : 0.13;
  const alphaEdge = isLight ? 0.26 : 0.42;

  // Left subtle slash pair
  ctx.fillStyle = rgba(accent, alphaMain);
  ctx.beginPath();
  ctx.moveTo(-80, 0);
  ctx.lineTo(280, 0);
  ctx.lineTo(40, BANNER_HEIGHT);
  ctx.lineTo(-320, BANNER_HEIGHT);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rgba(accent, alphaEdge);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(318, 0);
  ctx.lineTo(78, BANNER_HEIGHT);
  ctx.stroke();

  // Right opposing accent stripe
  ctx.fillStyle = rgba(accent, alphaMain * 0.9);
  ctx.beginPath();
  ctx.moveTo(BANNER_WIDTH - 240, 0);
  ctx.lineTo(BANNER_WIDTH + 40, 0);
  ctx.lineTo(BANNER_WIDTH - 200, BANNER_HEIGHT);
  ctx.lineTo(BANNER_WIDTH - 480, BANNER_HEIGHT);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rgba(accent, alphaEdge);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(BANNER_WIDTH - 515, BANNER_HEIGHT);
  ctx.lineTo(BANNER_WIDTH - 275, 0);
  ctx.stroke();
  ctx.restore();
}

function drawHudTicks(ctx: CanvasRenderingContext2D, color: string) {
  const mx = 376;
  const my = 112;
  const len = 32;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  // TL
  ctx.moveTo(mx, my + len);
  ctx.lineTo(mx, my);
  ctx.lineTo(mx + len, my);
  // TR
  ctx.moveTo(BANNER_WIDTH - mx - len, my);
  ctx.lineTo(BANNER_WIDTH - mx, my);
  ctx.lineTo(BANNER_WIDTH - mx, my + len);
  // BL (cleanly to the right of the X avatar guide)
  const blx = 740;
  ctx.moveTo(blx, BANNER_HEIGHT - my - len);
  ctx.lineTo(blx, BANNER_HEIGHT - my);
  ctx.lineTo(blx + len, BANNER_HEIGHT - my);
  // BR
  ctx.moveTo(BANNER_WIDTH - mx - len, BANNER_HEIGHT - my);
  ctx.lineTo(BANNER_WIDTH - mx, BANNER_HEIGHT - my);
  ctx.lineTo(BANNER_WIDTH - mx, BANNER_HEIGHT - my - len);
  ctx.stroke();
  ctx.restore();
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  if (!text) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    total += ctx.measureText(text[i]).width;
    if (i < text.length - 1) total += tracking;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: 'left' | 'center' | 'right' = 'left'
) {
  if (!text) return;
  const totalWidth = measureTrackedText(ctx, text, tracking);
  let cursorX = x;
  if (align === 'center') cursorX = x - totalWidth / 2;
  else if (align === 'right') cursorX = x - totalWidth;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + tracking;
  }
  ctx.textAlign = prevAlign;
}

function drawSafeZoneOverlay(ctx: CanvasRenderingContext2D) {
  ctx.save();
  const safeLeft = 340;
  const safeRight = BANNER_WIDTH - 340;
  const safeTop = 100;
  const safeBottom = BANNER_HEIGHT - 100;

  // Dim real X/Twitter crop margins (left/right ~11% on narrow/mobile + top/bottom 10%)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(0, 0, safeLeft, BANNER_HEIGHT);
  ctx.fillRect(safeRight, 0, BANNER_WIDTH - safeRight, BANNER_HEIGHT);
  ctx.fillRect(safeLeft, 0, safeRight - safeLeft, safeTop);
  ctx.fillRect(safeLeft, safeBottom, safeRight - safeLeft, BANNER_HEIGHT - safeBottom);

  // Dashed universal safe-area rectangle
  ctx.setLineDash([18, 14]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 3;
  ctx.strokeRect(safeLeft, safeTop, safeRight - safeLeft, safeBottom - safeTop);

  // Side crop labels
  ctx.setLineDash([]);
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(safeLeft / 2, BANNER_HEIGHT / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('ZONE CROP X', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(safeRight + (BANNER_WIDTH - safeRight) / 2, BANNER_HEIGHT / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('ZONE CROP X', 0, 0);
  ctx.restore();

  // X/Twitter circular avatar cutout simulation (bottom-left inside visible crop)
  const avX = 500;
  const avY = 895;
  const avR = 228;
  ctx.setLineDash([14, 10]);
  ctx.fillStyle = 'rgba(10, 10, 12, 0.74)';
  ctx.strokeStyle = 'rgba(255, 48, 70, 0.92)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(avX, avY, avR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Label inside avatar circle
  ctx.font = '700 30px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AVATAR X', avX, avY - 40);

  // Corner safe label pill
  ctx.font = '600 22px Inter, sans-serif';
  const badgeText = 'SAFE ZONE X · 2320×800';
  const bw = ctx.measureText(badgeText).width + 44;
  roundedRectPath(ctx, BANNER_WIDTH / 2 - bw / 2, safeTop + 14, bw, 44, 22);
  ctx.fillStyle = 'rgba(229, 13, 46, 0.9)';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(badgeText, BANNER_WIDTH / 2, safeTop + 36);
  ctx.restore();
}

export async function preloadBannerAssets(team: Team) {
  await Promise.all([
    document.fonts.ready,
    loadImage(team.logo),
    loadImage(team.flag),
    loadImage(LKL_ASSETS.crest),
    loadImage(LKL_ASSETS.wordmark),
    team.cityIndex >= 0 ? loadImage(LKL_ASSETS.skylineSprite) : Promise.resolve(null),
  ]);
}

function getEffectiveAccent(team: Team, config: BannerConfig): string {
  return config.customColor || team.color;
}

function drawLeagueWatermark(
  ctx: CanvasRenderingContext2D,
  crestImg: HTMLImageElement | null,
  wordmarkImg: HTMLImageElement | null,
  x: number,
  y: number,
  align: 'left' | 'right',
  isLight: boolean,
  accent: string
) {
  const color = isLight ? '#121216' : '#ffffff';
  const muted = isLight ? 'rgba(18, 18, 22, 0.62)' : 'rgba(255, 255, 255, 0.72)';

  const crestSize = 46;
  const wordH = 32;
  const wordW = wordmarkImg ? (wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wordH : 86;
  const seasonText = 'S2027';
  ctx.save();
  ctx.font = '700 24px Inter, sans-serif';
  const seasonW = measureTrackedText(ctx, seasonText, 4);

  const gap = 16;
  const totalW = crestSize + gap + wordW + gap + 2 + gap + seasonW;
  let startX = align === 'right' ? x - totalW : x;

  if (crestImg) {
    const crestTint = !isLight && relativeLuminance(accent) < 0.08 ? '#f4f4f6' : accent;
    drawTintedSvg(ctx, crestImg, startX, y - crestSize / 2, crestSize, crestSize, crestTint, 0.95);
  }
  startX += crestSize + gap;

  if (wordmarkImg) {
    drawTintedSvg(ctx, wordmarkImg, startX, y - wordH / 2, wordW, wordH, color, 0.92);
  }
  startX += wordW + gap;

  // Separator bar
  ctx.fillStyle = isLight ? 'rgba(18,18,22,0.22)' : 'rgba(255,255,255,0.25)';
  ctx.fillRect(startX, y - 16, 2, 32);
  startX += 2 + gap;

  ctx.fillStyle = muted;
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, seasonText, startX, y + 1, 4, 'left');
  ctx.restore();
}

function drawCityBadge(
  ctx: CanvasRenderingContext2D,
  team: Team,
  flagImg: HTMLImageElement | null,
  x: number,
  y: number,
  align: 'left' | 'center' | 'right',
  isLight: boolean,
  accent: string
) {
  if (team.isLeague) return;
  const cityText = team.city.toUpperCase();
  ctx.save();
  ctx.font = '700 24px Inter, sans-serif';
  const tracking = 4.5;
  const textW = measureTrackedText(ctx, cityText, tracking);
  const iconSize = 30;
  const gap = 14;
  const padX = 24;
  const pillH = 54;
  const pillW = padX * 2 + (flagImg ? iconSize + gap : 0) + textW;

  let leftX = x;
  if (align === 'center') leftX = x - pillW / 2;
  else if (align === 'right') leftX = x - pillW;

  roundedRectPath(ctx, leftX, y - pillH / 2, pillW, pillH, 27);
  ctx.fillStyle = isLight ? 'rgba(18, 18, 22, 0.08)' : 'rgba(10, 10, 14, 0.56)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(18, 18, 22, 0.16)' : rgba(accent, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();

  let cursorX = leftX + padX;
  if (flagImg) {
    ctx.save();
    // Soft clip rounded for rectangular flags
    roundedRectPath(ctx, cursorX, y - iconSize * 0.36, iconSize, iconSize * 0.72, 4);
    if (team.flag.endsWith('.svg')) {
      drawImageContain(ctx, flagImg, cursorX + iconSize / 2, y, iconSize, iconSize, 0.96);
    } else {
      ctx.clip();
      drawImageCover(ctx, flagImg, cursorX, y - iconSize * 0.36, iconSize, iconSize * 0.72);
    }
    ctx.restore();
    cursorX += iconSize + gap;
  }

  ctx.fillStyle = isLight ? '#18181c' : 'rgba(255, 255, 255, 0.92)';
  ctx.textBaseline = 'middle';
  drawTrackedText(ctx, cityText, cursorX, y + 1, tracking, 'left');
  ctx.restore();
}

function drawHeroLogo(
  ctx: CanvasRenderingContext2D,
  team: Team,
  logoImg: HTMLImageElement,
  cx: number,
  cy: number,
  size: number,
  accent: string,
  isLight: boolean
) {
  ctx.save();
  if (team.isLeague) {
    // Glowing crest tinted white/dark/accent
    const tint = isLight ? '#111115' : '#ffffff';
    ctx.shadowColor = rgba(accent, isLight ? 0.25 : 0.65);
    ctx.shadowBlur = 55;
    drawTintedSvg(ctx, logoImg, cx - size / 2, cy - size / 2, size, size, tint, 1);
    ctx.restore();
    return;
  }

  // Subtle rim glow behind logo so dark logos stay unmistakable on dark backgrounds
  const glowR = size * 0.62;
  const glow = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, glowR);
  if (isLight) {
    glow.addColorStop(0, rgba(accent, 0.26));
    glow.addColorStop(1, rgba(accent, 0));
  } else if (team.needsLightHalo) {
    glow.addColorStop(0, rgba('#ffffff', 0.22));
    glow.addColorStop(0.45, rgba(accent, 0.38));
    glow.addColorStop(1, rgba(accent, 0));
  } else {
    glow.addColorStop(0, rgba(accent, 0.42));
    glow.addColorStop(1, rgba(accent, 0));
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = isLight ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.68)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 14;
  drawImageContain(ctx, logoImg, cx, cy, size, size, 1);
  ctx.restore();
}

function drawPseudoComposite(
  ctx: CanvasRenderingContext2D,
  prefix: string,
  pseudo: string,
  cx: number,
  cy: number,
  maxWidth: number,
  baseFontSize: number,
  accent: string,
  variant: BannerConfig['variant'],
  align: 'center' | 'left' = 'center'
): { renderedHeight: number; renderedWidth: number } {
  const isLight = variant === 'light';
  const isClub = variant === 'club';

  const cleanPrefix = prefix.trim().toUpperCase();
  const cleanPseudo = (pseudo.trim() || 'LKL FAN').toUpperCase();
  const hasPrefix = cleanPrefix.length > 0;

  let fontSize = baseFontSize;
  const tracking = Math.round(fontSize * 0.032);
  const gap = Math.round(fontSize * 0.26);

  ctx.save();
  ctx.font = `400 ${fontSize}px Anton, Impact, sans-serif`;

  const measureFull = () => {
    const pw = hasPrefix ? measureTrackedText(ctx, cleanPrefix, tracking) : 0;
    const nw = measureTrackedText(ctx, cleanPseudo, tracking);
    return { pw, nw, total: pw + (hasPrefix ? gap : 0) + nw };
  };

  let dims = measureFull();
  if (dims.total > maxWidth) {
    const scale = maxWidth / dims.total;
    fontSize = Math.max(76, Math.floor(fontSize * scale));
    ctx.font = `400 ${fontSize}px Anton, Impact, sans-serif`;
    dims = measureFull();
  }

  const finalTracking = Math.round(fontSize * 0.032);
  const finalGap = Math.round(fontSize * 0.26);
  const pw = hasPrefix ? measureTrackedText(ctx, cleanPrefix, finalTracking) : 0;
  const nw = measureTrackedText(ctx, cleanPseudo, finalTracking);
  const total = pw + (hasPrefix ? finalGap : 0) + nw;

  let startX = align === 'center' ? cx - total / 2 : cx;
  ctx.textBaseline = 'middle';

  // Drop shadow for legibility
  const drawTextShadow = (isAccentPart: boolean) => {
    const accentLuminance = relativeLuminance(accent);
    if (isAccentPart && accentLuminance < 0.12) {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      return;
    }

    if (isAccentPart && accentLuminance > 0.72) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = 1;
      return;
    }

    if (isLight) {
      ctx.shadowColor = isAccentPart ? rgba(accent, 0.25) : 'rgba(0, 0, 0, 0.12)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
    } else {
      ctx.shadowColor = isClub ? 'rgba(0, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 14;
    }
  };

  // Prefix styling
  if (hasPrefix) {
    ctx.save();
    drawTextShadow(true);
    ctx.fillStyle =
      relativeLuminance(accent) < 0.12 ? mixColors(accent, '#ffffff', 0.24) : accent;
    drawTrackedText(ctx, cleanPrefix, startX, cy + 4, finalTracking, 'left');
    startX += pw + finalGap;
    ctx.restore();
  }

  // Main pseudo text
  ctx.save();
  drawTextShadow(false);
  ctx.fillStyle = isLight ? '#0e0e12' : '#ffffff';
  drawTrackedText(ctx, cleanPseudo, startX, cy + 4, finalTracking, 'left');
  ctx.restore();

  ctx.restore();
  return { renderedHeight: fontSize, renderedWidth: total };
}

function drawSubtitleTag(
  ctx: CanvasRenderingContext2D,
  subtitle: string,
  cx: number,
  cy: number,
  accent: string,
  variant: BannerConfig['variant'],
  align: 'center' | 'left' = 'center'
) {
  const clean = subtitle.trim().toUpperCase();
  if (!clean) return;
  const isLight = variant === 'light';
  const isClub = variant === 'club';

  ctx.save();
  ctx.font = '800 32px Inter, sans-serif';
  const tracking = 10;
  const tw = measureTrackedText(ctx, clean, tracking);
  ctx.textBaseline = 'middle';

  if (align === 'center') {
    // Flanked by razor-thin colored accent bars
    const lineLen = 84;
    const gap = 30;
    const lineColor = isClub ? 'rgba(255,255,255,0.55)' : rgba(accent, isLight ? 0.8 : 0.85);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2 - gap - lineLen, cy);
    ctx.lineTo(cx - tw / 2 - gap, cy);
    ctx.moveTo(cx + tw / 2 + gap, cy);
    ctx.lineTo(cx + tw / 2 + gap + lineLen, cy);
    ctx.stroke();

    ctx.fillStyle = isLight ? '#2a2a30' : 'rgba(255, 255, 255, 0.9)';
    drawTrackedText(ctx, clean, cx, cy + 1, tracking, 'center');
  } else {
    // Left pill accent bar
    ctx.fillStyle = isClub ? '#ffffff' : accent;
    ctx.fillRect(cx, cy - 3, 52, 6);
    ctx.fillStyle = isLight ? '#232328' : 'rgba(255, 255, 255, 0.92)';
    drawTrackedText(ctx, clean, cx + 74, cy + 1, tracking, 'left');
  }
  ctx.restore();
}

export async function renderBannerToCanvas(
  canvas: HTMLCanvasElement,
  team: Team,
  config: BannerConfig,
  options?: { includeSafeZone?: boolean }
) {
  canvas.width = BANNER_WIDTH;
  canvas.height = BANNER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = getEffectiveAccent(team, config);
  const isLight = config.variant === 'light';
  const isClub = config.variant === 'club';
  const isNoise = config.variant === 'noise';
  const skylineOp = config.showSkyline ? config.skylineIntensity / 100 : 0;

  // Load assets in parallel (cached after first load)
  const [logoImg, flagImg, crestImg, wordmarkImg, skylineSprite] = await Promise.all([
    loadImage(team.logo),
    loadImage(team.flag),
    loadImage(LKL_ASSETS.crest),
    loadImage(LKL_ASSETS.wordmark),
    team.cityIndex >= 0 && skylineOp > 0 ? loadImage(LKL_ASSETS.skylineSprite) : Promise.resolve(null),
  ]);

  ctx.clearRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

  // =========================================================
  // 1. BASE BACKGROUND
  // =========================================================
  if (isLight) {
    const bgGrad = ctx.createLinearGradient(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
    bgGrad.addColorStop(0, '#f7f5f1');
    bgGrad.addColorStop(0.5, '#efece6');
    bgGrad.addColorStop(1, '#e6e2da');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

    // Subtle colored wash corners
    const glowL = ctx.createRadialGradient(360, 120, 40, 360, 120, 1100);
    glowL.addColorStop(0, rgba(accent, 0.16));
    glowL.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = glowL;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

    const glowR = ctx.createRadialGradient(BANNER_WIDTH - 280, BANNER_HEIGHT - 80, 40, BANNER_WIDTH - 280, BANNER_HEIGHT - 80, 960);
    glowR.addColorStop(0, rgba(accent, 0.12));
    glowR.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = glowR;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  } else if (isClub) {
    const bgGrad = ctx.createLinearGradient(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
    bgGrad.addColorStop(0, adjustColor(accent, 0.28));
    bgGrad.addColorStop(0.45, adjustColor(accent, 0.72));
    bgGrad.addColorStop(1, adjustColor(accent, 0.18));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

    // Bright radial core
    const centerGlow = ctx.createRadialGradient(
      config.layout === 'split' ? 2280 : BANNER_WIDTH / 2,
      BANNER_HEIGHT / 2,
      100,
      config.layout === 'split' ? 2280 : BANNER_WIDTH / 2,
      BANNER_HEIGHT / 2,
      1450
    );
    centerGlow.addColorStop(0, rgba(accent, 0.7));
    centerGlow.addColorStop(0.55, rgba(accent, 0.18));
    centerGlow.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  } else if (isNoise) {
    const bgGrad = ctx.createRadialGradient(
      BANNER_WIDTH * 0.5,
      BANNER_HEIGHT * 0.42,
      120,
      BANNER_WIDTH * 0.5,
      BANNER_HEIGHT * 0.5,
      1800
    );
    bgGrad.addColorStop(0, adjustColor(accent, 0.36));
    bgGrad.addColorStop(0.48, '#17141a');
    bgGrad.addColorStop(1, '#08080a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  } else {
    // Classic LKL Dark Obsidian
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

    const glow = ctx.createRadialGradient(
      config.layout === 'split' ? 2320 : BANNER_WIDTH / 2,
      config.layout === 'split' ? 500 : 120,
      80,
      config.layout === 'split' ? 2320 : BANNER_WIDTH / 2,
      config.layout === 'split' ? 500 : 480,
      1520
    );
    glow.addColorStop(0, rgba(accent, 0.4));
    glow.addColorStop(0.5, rgba(accent, 0.1));
    glow.addColorStop(1, 'rgba(9,9,11,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  }

  // =========================================================
  // 2. CITY SKYLINE LAYER (FROM villes-2027.webp)
  // =========================================================
  if (skylineSprite && team.cityIndex >= 0 && skylineOp > 0) {
    if (config.layout === 'split') {
      // Dramatic angled right-side city slab
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(1860, 0);
      ctx.lineTo(BANNER_WIDTH, 0);
      ctx.lineTo(BANNER_WIDTH, BANNER_HEIGHT);
      ctx.lineTo(1560, BANNER_HEIGHT);
      ctx.closePath();
      ctx.clip();

      drawCitySkyline(
        ctx,
        skylineSprite,
        team.cityIndex,
        accent,
        1520,
        0,
        BANNER_WIDTH - 1520,
        BANNER_HEIGHT,
        skylineOp * (isLight ? 0.34 : isClub ? 0.44 : 0.42),
        isLight
      );

      // Soft left-edge fade inside the clipped slab
      const fadeGrad = ctx.createLinearGradient(1560, 0, 2120, 0);
      fadeGrad.addColorStop(0, isLight ? '#efece6' : isClub ? adjustColor(accent, 0.35) : '#09090b');
      fadeGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(1520, 0, 620, BANNER_HEIGHT);
      ctx.restore();

      // Razor-sharp diagonal divider line
      ctx.save();
      ctx.strokeStyle = isLight ? rgba(accent, 0.65) : isClub ? 'rgba(255,255,255,0.4)' : rgba(accent, 0.85);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(1860, 0);
      ctx.lineTo(1560, BANNER_HEIGHT);
      ctx.stroke();
      ctx.restore();
    } else {
      // Full-bleed atmospheric backdrop with vignette mask
      const alpha = skylineOp * (config.layout === 'minimal' ? 0.14 : isLight ? 0.17 : isClub ? 0.25 : 0.24);
      drawCitySkyline(ctx, skylineSprite, team.cityIndex, accent, 0, 0, BANNER_WIDTH, BANNER_HEIGHT, alpha, isLight);
    }
  }

  // =========================================================
  // 3. GEOMETRIC TEXTURES & GHOST TYPOGRAPHY
  // =========================================================
  drawSubtleGrid(ctx, isLight ? 'rgba(18,18,22,0.045)' : 'rgba(255,255,255,0.032)', 125);

  if (config.layout !== 'minimal') {
    drawDiagonalRibbons(ctx, accent, isLight, isClub);
  }

  if (isNoise) {
    drawScanlines(ctx, 'rgba(255,255,255,0.032)', 7);
    drawHudTicks(ctx, rgba(accent, 0.72));
  }

  // Giant subtle ghost wordmark behind classic/club/noise layouts
  if (config.layout !== 'minimal') {
    ctx.save();
    const ghostText = (team.isLeague ? 'LA LIGUE AMATEUR' : team.name).toUpperCase();
    ctx.font = '400 390px Anton, Impact, sans-serif';
    ctx.textBaseline = 'middle';
    const gx = config.layout === 'split' ? 92 : BANNER_WIDTH / 2;
    const gy = config.layout === 'split' ? 790 : BANNER_HEIGHT / 2 + 28;
    const gAlign = config.layout === 'split' ? 'left' : 'center';

    if (isNoise) {
      ctx.strokeStyle = rgba(accent, 0.14);
      ctx.lineWidth = 4;
      ctx.textAlign = gAlign;
      ctx.strokeText(ghostText, gx, gy);
    } else {
      ctx.fillStyle = isLight ? 'rgba(12,12,16,0.045)' : isClub ? 'rgba(255,255,255,0.065)' : 'rgba(255,255,255,0.038)';
      ctx.textAlign = gAlign;
      ctx.fillText(ghostText, gx, gy);
    }
    ctx.restore();
  }

  // Soft edge vignette on dark/club/noise so focal point pops
  if (!isLight) {
    const vig = ctx.createRadialGradient(
      BANNER_WIDTH / 2,
      BANNER_HEIGHT / 2,
      BANNER_HEIGHT * 0.65,
      BANNER_WIDTH / 2,
      BANNER_HEIGHT / 2,
      BANNER_WIDTH * 0.68
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, isClub ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  }

  // Top & Bottom hairline accent bar
  ctx.fillStyle = isLight ? accent : isClub ? 'rgba(255,255,255,0.35)' : accent;
  ctx.fillRect(0, 0, BANNER_WIDTH, 10);
  ctx.fillStyle = rgba(accent, isLight ? 0.25 : 0.4);
  ctx.fillRect(0, BANNER_HEIGHT - 6, BANNER_WIDTH, 6);

  // =========================================================
  // 4. LAYOUT COMPOSITION: CLASSIC / SPLIT / MINIMAL
  // All foreground elements are strictly constrained inside the
  // universal X/Twitter safe zone (x: 340..2660, y: 100..900) and
  // clear of the avatar cutout (cx: 500, cy: 895, r: 228).
  // =========================================================
  const SAFE_PAD_X = 376;
  const SAFE_TOP_Y = 148;
  const SAFE_BOTTOM_Y = BANNER_HEIGHT - 144;
  const RIGHT_CONTENT_SHIFT = 48;
  const CITY_BADGE_SHIFT = 24;

  const prefix = config.showPrefix ? config.customPrefix || team.tag : '';
  const pseudo = config.pseudo;
  const logoFactor = config.logoScale / 100;
  const textFactor = config.textScale / 100;

  if (config.layout === 'classic') {
    // Subtle watermark large logo behind text
    if (config.showLogo && logoImg) {
      const wmSize = Math.min(720 * logoFactor, 760);
      ctx.save();
      drawImageContain(
        ctx,
        logoImg,
        BANNER_WIDTH / 2,
        BANNER_HEIGHT / 2,
        wmSize,
        wmSize,
        isLight ? 0.14 : isClub ? 0.18 : 0.19
      );
      ctx.restore();

      // Crisp small emblem crown above pseudo (never clips above safe top)
      const crownSize = Math.min(148 * logoFactor, 168);
      drawHeroLogo(ctx, team, logoImg, BANNER_WIDTH / 2, 240, crownSize, accent, isLight);
    }

    // Main pseudo centered, strictly constrained horizontally inside universal safe zone
    const pseudoY = config.subtitle.trim() ? 492 : 514;
    drawPseudoComposite(
      ctx,
      prefix,
      pseudo,
      BANNER_WIDTH / 2,
      pseudoY,
      1960,
      Math.min(238 * textFactor, 258),
      accent,
      config.variant,
      'center'
    );

    // Role / Subtitle tag
    if (config.subtitle.trim()) {
      drawSubtitleTag(ctx, config.subtitle, BANNER_WIDTH / 2, pseudoY + 172, accent, config.variant, 'center');
    }

    // Top-left city badge (inside universal safe zone)
    if (config.showCity) {
      drawCityBadge(ctx, team, flagImg, SAFE_PAD_X + CITY_BADGE_SHIFT, SAFE_TOP_Y, 'left', isLight, accent);
    }

    // Top-right LKL brand mark (inside universal safe zone)
    if (config.showLeagueMark) {
      drawLeagueWatermark(
        ctx,
        crestImg,
        wordmarkImg,
        BANNER_WIDTH - SAFE_PAD_X - RIGHT_CONTENT_SHIFT,
        SAFE_TOP_Y,
        'right',
        isLight,
        accent
      );
    }

    // Bottom-center handle or team name (inside universal safe zone, clear of avatar)
    const bottomText = config.handle.trim() || (!team.isLeague ? `${team.name.toUpperCase()}` : '');
    if (bottomText) {
      ctx.save();
      ctx.font = '700 25px Inter, sans-serif';
      ctx.fillStyle = isLight ? 'rgba(18,18,22,0.56)' : 'rgba(255,255,255,0.58)';
      ctx.textBaseline = 'middle';
      const handleX = config.handle.trim()
        ? BANNER_WIDTH / 2 - RIGHT_CONTENT_SHIFT
        : BANNER_WIDTH / 2;
      drawTrackedText(ctx, bottomText, handleX, SAFE_BOTTOM_Y, 6, 'center');
      ctx.restore();
    }
  } else if (config.layout === 'split') {
    // Pro Broadcast Split: Everything inside x: 376..2624, y: 120..880 and clear of X avatar!
    const textLeftX = 384;
    const textMaxW = 1170;

    // Top-left city badge only for clubs (avoid duplicating LKL mark when LKL Officiel is selected)
    if (config.showCity && !team.isLeague) {
      drawCityBadge(ctx, team, flagImg, textLeftX + CITY_BADGE_SHIFT, 240, 'left', isLight, accent);
    } else if (!config.showLeagueMark) {
      drawLeagueWatermark(ctx, crestImg, wordmarkImg, textLeftX, 240, 'left', isLight, accent);
    }

    const pseudoY = 440;
    drawPseudoComposite(
      ctx,
      prefix,
      pseudo,
      textLeftX,
      pseudoY,
      textMaxW,
      Math.min(224 * textFactor, 248),
      accent,
      config.variant,
      'left'
    );

    // Subtitle / role under pseudo (well above avatar top y=667)
    if (config.subtitle.trim()) {
      drawSubtitleTag(ctx, config.subtitle, textLeftX, pseudoY + 150, accent, config.variant, 'left');
    }

    // Handle cleanly bottom-right inside universal safe zone (never crops on X!)
    if (config.handle.trim()) {
      ctx.save();
      ctx.font = '700 26px Inter, sans-serif';
      ctx.fillStyle = isLight ? 'rgba(18,18,22,0.68)' : 'rgba(255,255,255,0.72)';
      ctx.textBaseline = 'middle';
      drawTrackedText(
        ctx,
        config.handle.trim(),
        BANNER_WIDTH - SAFE_PAD_X - RIGHT_CONTENT_SHIFT,
        SAFE_BOTTOM_Y,
        4,
        'right'
      );
      ctx.restore();
    }

    // Right-side Hero Emblem inside geometric glowing frame (strictly inside x <= 2580, y: 145..855)
    if (config.showLogo && logoImg) {
      const lcx = 2210;
      const lcy = 500;
      const innerR = Math.min(286 * logoFactor, 308);
      const outerR = Math.min(320 * logoFactor, 344);
      const logoSize = Math.min(448 * logoFactor, 496);

      // Subtle circular orbital ring behind logo
      ctx.save();
      ctx.strokeStyle = isLight ? rgba(accent, 0.3) : isClub ? 'rgba(255,255,255,0.28)' : rgba(accent, 0.38);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(lcx, lcy, innerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([18, 22]);
      ctx.strokeStyle = isLight ? 'rgba(18,18,22,0.16)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lcx, lcy, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      drawHeroLogo(ctx, team, logoImg, lcx, lcy, logoSize, accent, isLight);
    }

    // Top-right league mark (strictly inside universal safe zone x <= 2624)
    if (config.showLeagueMark) {
      drawLeagueWatermark(
        ctx,
        crestImg,
        wordmarkImg,
        BANNER_WIDTH - SAFE_PAD_X - RIGHT_CONTENT_SHIFT,
        SAFE_TOP_Y,
        'right',
        isLight,
        accent
      );
    }
  } else {
    // MINIMAL (BCC-inspired ultra-clean centered identity, strictly inside universal safe zone)
    const centerY = config.subtitle.trim() ? 492 : 518;

    if (config.showLogo && logoImg) {
      const minLogoSize = Math.min(176 * logoFactor, 198);
      drawHeroLogo(ctx, team, logoImg, BANNER_WIDTH / 2, 270, minLogoSize, accent, isLight);
    }

    drawPseudoComposite(
      ctx,
      prefix,
      pseudo,
      BANNER_WIDTH / 2,
      centerY,
      1960,
      Math.min(212 * textFactor, 236),
      accent,
      config.variant,
      'center'
    );

    if (config.subtitle.trim()) {
      ctx.save();
      ctx.font = '700 28px Inter, sans-serif';
      ctx.fillStyle = isLight ? 'rgba(18,18,22,0.68)' : 'rgba(255,255,255,0.72)';
      ctx.textBaseline = 'middle';
      drawTrackedText(ctx, config.subtitle.trim().toUpperCase(), BANNER_WIDTH / 2, centerY + 150, 10, 'center');
      ctx.restore();
    }

    // Subtle micro footer line constrained inside x: 740..2260 so it never hits crop OR avatar
    const parts: string[] = [];
    if (!team.isLeague) parts.push(team.name.toUpperCase());
    if (config.showCity && !team.isLeague) parts.push(team.city.toUpperCase());
    if (config.showLeagueMark) parts.push('LKL · 2027');
    if (config.handle.trim()) parts.push(config.handle.trim().toUpperCase());

    if (parts.length > 0) {
      const footerStr = parts.join('   ·   ');
      ctx.save();
      let fSize = 22;
      let fTrack = 4.2;
      ctx.font = `600 ${fSize}px Inter, sans-serif`;
      const maxFooterW = 1480;
      let measured = measureTrackedText(ctx, footerStr, fTrack);
      if (measured > maxFooterW) {
        const ratio = maxFooterW / measured;
        fSize = Math.max(16, Math.floor(fSize * ratio));
        fTrack = Math.max(2, fTrack * ratio);
        ctx.font = `600 ${fSize}px Inter, sans-serif`;
        measured = measureTrackedText(ctx, footerStr, fTrack);
      }
      ctx.fillStyle = isLight ? 'rgba(18,18,22,0.48)' : 'rgba(255,255,255,0.48)';
      ctx.textBaseline = 'middle';
      drawTrackedText(ctx, footerStr, BANNER_WIDTH / 2, SAFE_BOTTOM_Y, fTrack, 'center');
      ctx.restore();
    }
  }

  // =========================================================
  // 5. EDITORIAL GRAIN FINISH
  // =========================================================
  drawGrain(ctx, isNoise ? 0.12 : isLight ? 0.045 : 0.055, isLight ? 'multiply' : 'overlay');

  // =========================================================
  // 6. OPTIONAL TWITTER / X SAFE ZONE OVERLAY (PREVIEW ONLY)
  // =========================================================
  if (options?.includeSafeZone) {
    drawSafeZoneOverlay(ctx);
  }
}

export function getExportFilename(team: Team, config: BannerConfig): string {
  const safePseudo = (config.pseudo.trim() || 'fan')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toUpperCase() || 'FAN';
  return `LKL-banner-${team.slug}-${config.variant}-${safePseudo}.png`;
}
