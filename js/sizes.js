// Catalog of ad sizes for Google & Meta, grouped by platform/placement.
// Each size: { id, w, h, name, orientation } — orientation derived automatically.

function orient(w, h) {
  if (w === h) return 'square';
  return w > h ? 'landscape' : 'portrait';
}

const RAW = {
  'Google Display': [
    ['gd_300x250', 300, 250, 'Medium Rectangle'],
    ['gd_336x280', 336, 280, 'Large Rectangle'],
    ['gd_728x90', 728, 90, 'Leaderboard'],
    ['gd_970x90', 970, 90, 'Large Leaderboard'],
    ['gd_970x250', 970, 250, 'Billboard'],
    ['gd_300x600', 300, 600, 'Half Page'],
    ['gd_160x600', 160, 600, 'Wide Skyscraper'],
    ['gd_120x600', 120, 600, 'Skyscraper'],
    ['gd_320x50', 320, 50, 'Mobile Banner'],
    ['gd_320x100', 320, 100, 'Large Mobile Banner'],
    ['gd_250x250', 250, 250, 'Square'],
    ['gd_200x200', 200, 200, 'Small Square'],
    ['gd_468x60', 468, 60, 'Banner'],
  ],
  'Google — Responsive / App': [
    ['gr_1200x628', 1200, 628, 'Landscape Image'],
    ['gr_1200x1200', 1200, 1200, 'Square Image'],
    ['gr_1200x300', 1200, 300, 'Logo Landscape'],
    ['gr_960x1200', 960, 1200, 'Portrait Image'],
  ],
  'Meta — Facebook': [
    ['fb_1200x628', 1200, 628, 'Feed / Link Ad'],
    ['fb_1080x1080', 1080, 1080, 'Feed Square'],
    ['fb_1080x1350', 1080, 1350, 'Feed Portrait'],
    ['fb_1080x1920', 1080, 1920, 'Story / Reel'],
    ['fb_1080x566', 1080, 566, 'Landscape'],
  ],
  'Meta — Instagram': [
    ['ig_1080x1080', 1080, 1080, 'Feed Square'],
    ['ig_1080x1350', 1080, 1350, 'Feed Portrait'],
    ['ig_1080x1920', 1080, 1920, 'Story / Reel'],
    ['ig_1080x608', 1080, 608, 'Feed Landscape'],
  ],
};

export const SIZE_GROUPS = Object.entries(RAW).map(([group, items]) => ({
  group,
  sizes: items.map(([id, w, h, name]) => ({
    id, w, h, name, group,
    orientation: orient(w, h),
    label: `${w}×${h}`,
  })),
}));

export const ALL_SIZES = SIZE_GROUPS.flatMap((g) => g.sizes);

export function sizeById(id) {
  return ALL_SIZES.find((s) => s.id === id) || null;
}

// Sensible default selection: the most-used sizes across both platforms.
export const DEFAULT_SIZE_IDS = [
  'gd_300x250', 'gd_728x90', 'gd_300x600', 'gd_160x600', 'gd_320x100', 'gd_970x250',
  'fb_1080x1080', 'fb_1080x1350', 'fb_1080x1920', 'fb_1200x628',
];
