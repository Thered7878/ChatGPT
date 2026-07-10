// Canvas rendering engine. Draws a creative for a given size from a resolved
// "style" (template + color scheme) + brand kit + copy. Responsive: layout
// adapts to orientation and scale so the same creative works from a 320×50
// mobile banner up to a 1080×1920 story. Handles RTL (Hebrew) text.

const imgCache = new Map();
export function loadImage(dataUrl) {
  if (!dataUrl) return Promise.resolve(null);
  if (imgCache.has(dataUrl)) return Promise.resolve(imgCache.get(dataUrl));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { imgCache.set(dataUrl, img); resolve(img); };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

const RTL = /[֐-׿؀-ۿ]/;
function isRtl(t) { return RTL.test(t || ''); }

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Word-wrap + auto-fit text into a box. Returns {lines, fontSize, lineHeight}.
function layoutText(ctx, text, { maxWidth, maxHeight, maxFont, minFont, weight, family, maxLines }) {
  text = (text || '').trim();
  const wrapAt = maxWidth * 0.97; // small safety margin so glyphs never touch the edge
  for (let fs = maxFont; fs >= minFont; fs -= 1) {
    ctx.font = `${weight} ${fs}px ${family}`;
    const words = text.split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width <= wrapAt || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    const lineHeight = fs * 1.18;
    if (lines.length <= maxLines && lines.length * lineHeight <= maxHeight) {
      return { lines, fontSize: fs, lineHeight };
    }
  }
  // Fallback: force smallest, clip lines.
  ctx.font = `${weight} ${minFont}px ${family}`;
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width <= maxWidth || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return { lines: lines.slice(0, maxLines), fontSize: minFont, lineHeight: minFont * 1.18 };
}

function drawParagraph(ctx, lines, x, yTop, lineHeight, align) {
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  lines.forEach((ln, i) => ctx.fillText(ln, x, yTop + i * lineHeight));
  return yTop + lines.length * lineHeight;
}

function paintBackground(ctx, W, H, style) {
  const { scheme } = style;
  const [c1, c2] = scheme.bgColors;
  if (scheme.bg === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = c1;
  }
  ctx.fillRect(0, 0, W, H);

  // decorative accent shape (subtle) for larger canvases
  if (scheme.decor && Math.min(W, H) >= 200) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = scheme.accentColor;
    const r = Math.max(W, H) * 0.5;
    ctx.beginPath();
    ctx.arc(W, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawLogo(ctx, img, x, y, maxW, maxH, align) {
  if (!img) return { w: 0, h: 0 };
  const ratio = Math.min(maxW / img.width, maxH / img.height);
  const w = img.width * ratio;
  const h = img.height * ratio;
  let dx = x;
  if (align === 'center') dx = x - w / 2;
  else if (align === 'right') dx = x - w;
  ctx.drawImage(img, dx, y, w, h);
  return { w, h };
}

function drawCTA(ctx, text, cx, cy, style, scale) {
  if (!text) return;
  const family = style.brand.font;
  const fs = Math.max(11, 15 * scale);
  ctx.font = `700 ${fs}px ${family}`;
  const padX = fs * 0.9;
  const padY = fs * 0.55;
  const tw = ctx.measureText(text).width;
  const bw = tw + padX * 2;
  const bh = fs + padY * 2;
  const x = cx - bw / 2;
  const y = cy - bh / 2;
  ctx.fillStyle = style.scheme.ctaBg;
  roundRect(ctx, x, y, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = style.scheme.ctaText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = isRtl(text) ? 'rtl' : 'ltr';
  ctx.fillText(text, cx, y + bh / 2 + fs * 0.05);
  return bh;
}

// Main entry. size = {w,h}. Returns nothing; draws onto ctx sized to size.
export function renderCreative(ctx, size, style, logoImg) {
  const W = size.w;
  const H = size.h;
  const brand = style.brand;
  const copy = style.copy;
  const scale = Math.min(W, H) / 300 + 0.35; // scale factor for text
  const pad = Math.max(10, Math.min(W, H) * 0.07);
  const family = brand.font;

  ctx.clearRect(0, 0, W, H);
  paintBackground(ctx, W, H, style);

  const isTiny = H <= 120; // short strip banners (leaderboards, mobile): horizontal layout
  const align = style.scheme.align; // 'right'|'center'|'left'
  ctx.direction = isRtl(copy.headline) ? 'rtl' : 'ltr';

  let anchorX;
  if (align === 'center') anchorX = W / 2;
  else if (align === 'right') anchorX = W - pad;
  else anchorX = pad;

  if (isTiny) {
    renderTiny(ctx, W, H, style, logoImg, scale, pad);
    drawFrame(ctx, W, H, style);
    return;
  }

  // ---- Standard layout (square / portrait / landscape) ----
  const contentW = W - pad * 2;
  const logoMaxH = Math.min(H * 0.16, 90 * scale);
  const logoMaxW = Math.min(contentW * 0.6, 220 * scale);

  let y = pad;
  const logoTop = style.template === 'hero' || style.scheme.logoPlacement === 'bottom' ? false : true;

  ctx.fillStyle = style.scheme.textColor;

  if (logoTop && logoImg) {
    const lx = align === 'center' ? W / 2 : align === 'right' ? W - pad : pad;
    const { h } = drawLogo(ctx, logoImg, lx, y, logoMaxW, logoMaxH, align);
    y += h + pad * 0.6;
  } else if (logoTop && !logoImg) {
    // text logotype fallback
    ctx.font = `800 ${Math.max(16, 22 * scale)}px ${family}`;
    ctx.textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = style.scheme.accentColor;
    ctx.fillText(brand.brandName, anchorX, y);
    y += Math.max(16, 22 * scale) * 1.3 + pad * 0.3;
    ctx.fillStyle = style.scheme.textColor;
  }

  // Headline
  const headBox = layoutText(ctx, copy.headline, {
    maxWidth: contentW,
    maxHeight: H * 0.5,
    maxFont: Math.min(64, H * 0.16),
    minFont: 14,
    weight: '800',
    family,
    maxLines: H > W ? 5 : 3,
  });
  ctx.fillStyle = style.scheme.textColor;
  y = drawParagraph(ctx, headBox.lines, anchorX, y, headBox.lineHeight, ctx.textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left');
  y += pad * 0.4;

  // Subhead (only if room)
  if (copy.subhead && H > 180) {
    const subBox = layoutText(ctx, copy.subhead, {
      maxWidth: contentW,
      maxHeight: H * 0.25,
      maxFont: Math.min(26, headBox.fontSize * 0.5),
      minFont: 11,
      weight: '400',
      family,
      maxLines: 3,
    });
    ctx.fillStyle = style.scheme.subColor;
    y = drawParagraph(ctx, subBox.lines, anchorX, y, subBox.lineHeight, align === 'center' ? 'center' : align === 'right' ? 'right' : 'left');
  }

  // CTA — anchored near bottom
  if (copy.cta) {
    const cx = align === 'center' ? W / 2 : align === 'right' ? W - pad - measureCTAHalf(ctx, copy.cta, style, scale) : pad + measureCTAHalf(ctx, copy.cta, style, scale);
    drawCTA(ctx, copy.cta, cx, H - pad - 14 * scale, style, scale);
  }

  drawFrame(ctx, W, H, style);
}

function measureCTAHalf(ctx, text, style, scale) {
  const fs = Math.max(11, 15 * scale);
  ctx.font = `700 ${fs}px ${style.brand.font}`;
  return (ctx.measureText(text).width + fs * 1.8) / 2;
}

// Thin banner layout: logo on one side, text center, CTA on the other side.
function renderTiny(ctx, W, H, style, logoImg, scale, pad) {
  const family = style.brand.font;
  const copy = style.copy;
  ctx.fillStyle = style.scheme.textColor;
  const s = Math.min(1, H / 60);
  const p = Math.max(6, W * 0.03);

  let leftX = p;
  if (logoImg) {
    const { w } = drawLogo(ctx, logoImg, p, (H - H * 0.6) / 2, W * 0.22, H * 0.6, 'left');
    leftX = p + w + p;
  } else {
    ctx.font = `800 ${Math.max(11, 14 * s)}px ${family}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = style.scheme.accentColor;
    ctx.fillText(style.brand.brandName, p, H / 2);
    leftX = p + ctx.measureText(style.brand.brandName).width + p;
    ctx.fillStyle = style.scheme.textColor;
  }

  // CTA chip on the right
  let rightX = W - p;
  if (copy.cta) {
    const fs = Math.max(10, 12 * s);
    ctx.font = `700 ${fs}px ${family}`;
    const tw = ctx.measureText(copy.cta).width;
    const bw = tw + fs * 1.4;
    const bh = Math.min(H * 0.7, fs + fs * 0.9);
    const x = W - p - bw;
    const yy = (H - bh) / 2;
    ctx.fillStyle = style.scheme.ctaBg;
    roundRect(ctx, x, yy, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = style.scheme.ctaText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(copy.cta, x + bw / 2, yy + bh / 2);
    rightX = x - p;
  }

  // Headline in the middle space
  const midW = rightX - leftX;
  if (midW > 40) {
    ctx.direction = isRtl(copy.headline) ? 'rtl' : 'ltr';
    ctx.fillStyle = style.scheme.textColor;
    const box = layoutText(ctx, copy.headline, {
      maxWidth: midW, maxHeight: H * 0.9, maxFont: Math.max(12, H * 0.34),
      minFont: 9, weight: '800', family, maxLines: 2,
    });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const totalH = box.lines.length * box.lineHeight;
    box.lines.forEach((ln, i) =>
      ctx.fillText(ln, leftX + midW / 2, H / 2 - totalH / 2 + box.lineHeight / 2 + i * box.lineHeight));
  }
}

function drawFrame(ctx, W, H, style) {
  if (!style.scheme.border) return;
  ctx.strokeStyle = style.scheme.accentColor;
  ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.008);
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, W - ctx.lineWidth, H - ctx.lineWidth);
}
