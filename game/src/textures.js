// Kepler Nocturne — Offscreen procedural 3D-shaded planet & surface sprite baker
window.KN = window.KN || {};

KN.hexToRgb = function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

KN.lerpRgb = function lerpRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
};

// Pre-render each planet into a crisp shaded sphere sprite with surface bands, continents, or fissures
KN.bakePlanetSprite = function bakePlanetSprite(planet, seed) {
  const r = Math.ceil(planet.radius);
  const pad = 4;
  const size = (r + pad) * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;

  const cBase = KN.hexToRgb(planet.baseColor);
  const cMid = KN.hexToRgb(planet.midColor);
  const cAcc = KN.hexToRgb(planet.accentColor);
  const cAtmo = KN.hexToRgb(planet.atmoColor);

  // Light direction points from planet toward central star Kepler Prime at (0, 0)
  const dist = Math.hypot(planet.x, planet.y) || 1;
  const lx = -planet.x / dist;
  const ly = -planet.y / dist;
  const lz = 0.52;
  const lLen = Math.hypot(lx, ly, lz);
  const nlx = lx / lLen;
  const nly = ly / lLen;
  const nlz = lz / lLen;

  const cx = size / 2;
  const cy = size / 2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / r;
      const dy = (py - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1.0) continue;

      const dz = Math.sqrt(Math.max(0, 1 - d2));
      // Spherical UV projection for realistic surface curvature
      const u = Math.atan2(dx, dz) * 1.65;
      const v = Math.asin(Math.max(-1, Math.min(1, dy))) * 1.65;
      const n = KN.fbm2D(u * 2.2 + 4, v * 2.2 + 4, seed + planet.id * 97, 4);

      let rgb;
      if (planet.kind === 'ringed') {
        const band = 0.5 + 0.5 * Math.sin(v * 6.5 + n * 3.8);
        rgb = band < 0.5 ? KN.lerpRgb(cBase, cMid, band * 2) : KN.lerpRgb(cMid, cAcc, (band - 0.5) * 2);
      } else if (planet.kind === 'volcanic') {
        const crack = Math.abs(n - 0.52);
        rgb = crack < 0.055 ? cAcc : KN.lerpRgb(cBase, cMid, n * 1.2);
      } else if (planet.kind === 'ocean') {
        const cloud = KN.fbm2D(u * 3.5 + 11, v * 3.5 - 3, seed + 511, 3);
        if (n > 0.54) rgb = KN.lerpRgb(cMid, cAcc, (n - 0.54) * 2.4);
        else rgb = KN.lerpRgb(cBase, cMid, n * 1.6);
        if (cloud > 0.62) rgb = KN.lerpRgb(rgb, [235, 248, 255], (cloud - 0.62) * 2.1);
      } else if (planet.kind === 'ice') {
        const ridge = Math.abs(n - 0.48);
        rgb = ridge < 0.04 ? cAcc : KN.lerpRgb(cBase, cMid, n * 1.3);
      } else if (planet.kind === 'monolith') {
        const grid = (Math.abs(Math.sin(u * 8)) < 0.08 || Math.abs(Math.sin(v * 8)) < 0.08) ? 1 : 0;
        rgb = grid ? cAcc : KN.lerpRgb(cBase, cMid, n);
      } else {
        // Singularity core: pitch dark event horizon with violet-coral gravitational rim
        const rim = Math.pow(1 - dz, 2.2);
        rgb = KN.lerpRgb(cBase, rim > 0.45 ? cAcc : cMid, rim * 1.15);
      }

      // Lambertian terminator lighting + atmospheric Fresnel limb glow
      let shade = 1;
      if (planet.kind !== 'singularity') {
        const ndl = dx * nlx + dy * nly + dz * nlz;
        shade = 0.16 + 0.92 * Math.max(0, ndl);
        if (planet.kind === 'volcanic' && Math.abs(n - 0.52) < 0.055) {
          shade = Math.max(shade, 0.85);
        }
      }
      const fresnel = Math.pow(1 - dz, 3.0) * (planet.kind === 'singularity' ? 0.9 : 0.62);
      const edgeAlpha = d2 > 0.94 ? Math.max(0, (1 - d2) / 0.06) : 1;

      const idx = (py * size + px) * 4;
      data[idx] = Math.min(255, Math.round(rgb[0] * shade + cAtmo[0] * fresnel));
      data[idx + 1] = Math.min(255, Math.round(rgb[1] * shade + cAtmo[1] * fresnel));
      data[idx + 2] = Math.min(255, Math.round(rgb[2] * shade + cAtmo[2] * fresnel));
      data[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }

  octx.putImageData(img, 0, 0);
  return off;
};
