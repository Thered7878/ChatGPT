// Creative-direction generator. From a brand kit it produces distinct
// "styles" (template + color scheme + copy angle). This is the "suggest
// different creatives" capability.

export const TEMPLATES = [
  { id: 'hero', name: 'Hero — כותרת ענקית' },
  { id: 'split', name: 'Split — לוגו למעלה, CTA למטה' },
  { id: 'minimal', name: 'Minimal — נקי וממורכז' },
  { id: 'bold', name: 'Bold — צבע מלא + מסגרת' },
];

// Copy angles: alternative headline/subhead framing built from brand fields.
function copyAngles(brand) {
  const b = brand.brandName;
  const s = brand.slogan;
  return [
    { headline: s, subhead: b, cta: brand.cta },
    { headline: b, subhead: s, cta: brand.cta },
    { headline: s, subhead: '', cta: brand.cta },
    { headline: `${b} — ${s}`, subhead: '', cta: brand.cta },
  ];
}

function scheme(bg, bgColors, textColor, subColor, accentColor, ctaBg, ctaText, extra = {}) {
  return {
    bg, bgColors, textColor, subColor, accentColor, ctaBg, ctaText,
    align: 'right', logoPlacement: 'top', decor: true, border: false, ...extra,
  };
}

// Build a palette of color schemes from the brand colors.
function schemes(brand) {
  const c = brand.colors;
  return [
    // 0: gradient primary -> secondary, light text
    scheme('gradient', [c.primary, c.secondary], c.light, hexAlpha(c.light, 0.85), c.accent, c.accent, c.dark, { decor: true }),
    // 1: dark background, accent highlights
    scheme('solid', [c.dark, c.dark], c.light, hexAlpha(c.light, 0.7), c.accent, c.accent, c.dark, { decor: true }),
    // 2: light background, primary text
    scheme('solid', [c.light, c.light], c.dark, hexAlpha(c.dark, 0.65), c.primary, c.primary, c.light, { decor: false, border: false }),
    // 3: bold primary fill, light text, border
    scheme('solid', [c.primary, c.primary], c.light, hexAlpha(c.light, 0.8), c.accent, c.light, c.primary, { decor: false, border: true }),
    // 4: accent-forward gradient
    scheme('gradient', [c.accent, c.primary], c.light, hexAlpha(c.light, 0.85), c.light, c.dark, c.light, { decor: false }),
    // 5: light with centered layout
    scheme('solid', [c.light, c.light], c.dark, hexAlpha(c.dark, 0.6), c.secondary, c.secondary, c.light, { align: 'center', decor: false }),
  ];
}

function hexAlpha(hex, a) {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// Deterministic set of N variations (no randomness → reproducible previews).
export function generateVariations(brand, n = 6) {
  const schs = schemes(brand);
  const angles = copyAngles(brand);
  const combos = [
    { t: 'hero', s: 0, c: 0 },
    { t: 'bold', s: 3, c: 3 },
    { t: 'minimal', s: 2, c: 2 },
    { t: 'split', s: 1, c: 1 },
    { t: 'hero', s: 4, c: 0 },
    { t: 'minimal', s: 5, c: 2 },
    { t: 'bold', s: 1, c: 3 },
    { t: 'split', s: 0, c: 1 },
  ];
  return combos.slice(0, n).map((combo, i) => ({
    id: `var_${i}`,
    name: `כיוון ${i + 1}`,
    template: combo.t,
    scheme: schs[combo.s],
    copy: { ...angles[combo.c] },
    brand,
  }));
}

// Resolve a saved spec (template + scheme snapshot + copy) into a render style.
export function styleFromSpec(spec, brand) {
  return {
    template: spec.template,
    scheme: spec.scheme,
    copy: spec.copy,
    brand,
  };
}
