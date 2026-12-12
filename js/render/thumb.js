// Small paintings of a level's picture for the gallery, the home card and the
// win screen. `mode`: 'art' (full colour), 'silhouette' (a teaser shape) or
// 'ghost' (a faint outline for skipped pieces).

import { COLORS } from '../core/palette.js';

export function drawPicture(canvas, pic, { mode = 'art', pad = 0.08 } = {}) {
  const css = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.max(16, Math.round((css.width || canvas.width) * dpr));
  const H = Math.max(16, Math.round((css.height || canvas.height) * dpr));
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  if (!pic || !pic.w) return;
  const t = Math.min((W * (1 - pad * 2)) / pic.w, (H * (1 - pad * 2)) / pic.h);
  const ox = (W - t * pic.w) / 2, oy = (H - t * pic.h) / 2;
  const gap = t >= 6 ? Math.max(0.5, t * 0.06) : 0;
  for (let y = 0; y < pic.h; y++) {
    for (let x = 0; x < pic.w; x++) {
      const k = pic.keys[y * pic.w + x];
      if (k == null) continue;
      const px = ox + x * t, py = oy + y * t;
      if (mode === 'silhouette') g.fillStyle = 'rgba(70,50,90,0.85)';
      else if (mode === 'ghost') g.fillStyle = 'rgba(255,255,255,0.12)';
      else g.fillStyle = COLORS[k].hex;
      g.fillRect(px + gap, py + gap, t - gap * 2, t - gap * 2);
      if (mode === 'art' && t >= 5) {
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(px + gap, py + gap, t - gap * 2, Math.max(1, t * 0.18));
        g.fillStyle = 'rgba(40,10,40,0.16)';
        g.fillRect(px + gap, py + t - gap - Math.max(1, t * 0.16), t - gap * 2, Math.max(1, t * 0.16));
      }
    }
  }
}
