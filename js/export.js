// Export: static PNG (full resolution) and dynamic self-contained animated
// HTML5 banner (valid for Google Ads / Meta HTML5 uploads).

import { renderCreative } from './render.js';

export function renderToCanvas(size, style, logoImg) {
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  renderCreative(ctx, size, style, logoImg);
  return canvas;
}

function download(filename, href) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function slug(s) {
  return (s || 'ad').toString().replace(/[^\w֐-׿-]+/g, '_').slice(0, 40);
}

export function exportPNG(size, style, logoImg, name) {
  const canvas = renderToCanvas(size, style, logoImg);
  download(`${slug(name)}_${size.w}x${size.h}.png`, canvas.toDataURL('image/png'));
}

export async function exportAllPNG(sizes, style, logoImg, name, onProgress) {
  for (let i = 0; i < sizes.length; i++) {
    exportPNG(sizes[i], style, logoImg, name);
    if (onProgress) onProgress(i + 1, sizes.length);
    await new Promise((r) => setTimeout(r, 350)); // avoid browser blocking rapid downloads
  }
}

// Build a self-contained animated HTML5 banner. The rendered creative is the
// base image; CSS adds an entrance animation + CTA pulse + light sweep.
export function buildDynamicHTML(size, style, logoImg, name) {
  const dataUrl = renderToCanvas(size, style, logoImg).toDataURL('image/png');
  const title = `${slug(name)}_${size.w}x${size.h}`;
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="ad.size" content="width=${size.w},height=${size.h}">
<title>${title}</title>
<style>
  html,body{margin:0;padding:0;background:transparent}
  .ad{position:relative;width:${size.w}px;height:${size.h}px;overflow:hidden;
      border-radius:2px;cursor:pointer}
  .ad img{position:absolute;inset:0;width:100%;height:100%;display:block;
      animation:pop .7s cubic-bezier(.2,.9,.3,1.4) both}
  .sheen{position:absolute;top:0;left:-60%;width:40%;height:100%;
      background:linear-gradient(115deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.35) 50%,rgba(255,255,255,0) 100%);
      transform:skewX(-18deg);animation:sweep 3.2s ease-in-out 1s infinite}
  .pulse{position:absolute;inset:0;box-shadow:inset 0 0 0 0 rgba(255,255,255,0);
      animation:none}
  @keyframes pop{0%{opacity:0;transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}
  @keyframes sweep{0%{left:-60%}55%{left:130%}100%{left:130%}}
</style>
</head>
<body>
  <a class="ad" href="%%CLICK_URL_UNESC%%" target="_blank" rel="noopener">
    <img src="${dataUrl}" alt="${slug(name)}">
    <span class="sheen"></span>
  </a>
</body>
</html>`;
}

export function exportDynamicHTML(size, style, logoImg, name) {
  const html = buildDynamicHTML(size, style, logoImg, name);
  const blob = new Blob([html], { type: 'text/html' });
  download(`${slug(name)}_${size.w}x${size.h}.html`, URL.createObjectURL(blob));
}
