// Kepler Nocturne V4 — Procedural offscreen baker for nebulae, 3D planets, 2x asteroids, and alien terrain

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

function lerpRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function bakeNebulaBackdrop(seed, width = 320, height = 180) {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  const img = octx.createImageData(width, height);
  const data = img.data;
  const deepVoid = [5, 9, 20];
  const tealNeb = [16, 88, 112];
  const indigoNeb = [34, 44, 108];
  const violetNeb = [94, 48, 142];
  const amberNeb = [172, 88, 44];

  for (let py = 0; py < height; py++) {
    const ny = py / height;
    for (let px = 0; px < width; px++) {
      const nx = px / width;
      const wx = fbm2D(nx * 3.2 + 2.1, ny * 2.4 + 0.7, seed + 19, 3);
      const wy = fbm2D(nx * 3.2 + 7.4, ny * 2.4 + 5.3, seed + 43, 3);
      const cA = fbm2D(nx * 3.8 + wx * 1.4, ny * 2.6 + wy * 1.4, seed + 89, 4);
      const cB = fbm2D(nx * 4.5 - wy * 1.2 + 6, ny * 3.2 + wx * 1.2, seed + 131, 4);
      const fil = Math.max(0, 1 - Math.abs(cA - 0.52) * 5.2);
      let rgb = lerpRgb(deepVoid, indigoNeb, Math.min(0.82, Math.max(0, (cA - 0.34) * 1.45)));
      rgb = lerpRgb(rgb, tealNeb, Math.min(0.68, Math.max(0, (cB - 0.42) * 1.55)));
      rgb = lerpRgb(rgb, violetNeb, Math.min(0.62, Math.max(0, (cA * cB - 0.22) * 2.3)));
      rgb = lerpRgb(rgb, amberNeb, Math.min(0.55, fil * Math.max(0, cB - 0.44) * 1.7));
      const idx = (py * width + px) * 4;
      data[idx] = rgb[0]; data[idx + 1] = rgb[1]; data[idx + 2] = rgb[2]; data[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

function bakePlanetSprite(planet, seed) {
  const r = Math.ceil(planet.radius);
  const size = (r + 4) * 2;
  const off = document.createElement('canvas');
  off.width = size; off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;
  const cBase = hexToRgb(planet.baseColor);
  const cMid = hexToRgb(planet.midColor);
  const cAcc = hexToRgb(planet.accentColor);
  const cAtmo = hexToRgb(planet.atmoColor);
  const dist = Math.hypot(planet.x, planet.y) || 1;
  const lLen = Math.hypot(-planet.x / dist, -planet.y / dist, 0.56);
  const nlx = -planet.x / dist / lLen;
  const nly = -planet.y / dist / lLen;
  const nlz = 0.56 / lLen;
  const cx = size / 2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / r;
      const dy = (py - cx) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1.0) continue;
      const dz = Math.sqrt(Math.max(0, 1 - d2));
      const u = Math.atan2(dx, dz) * 1.65;
      const v = Math.asin(Math.max(-1, Math.min(1, dy))) * 1.65;
      const n = fbm2D(u * 2.3 + 4, v * 2.3 + 4, seed + planet.id * 97, 4);

      let rgb;
      if (planet.kind === 'ringed') {
        const band = 0.5 + 0.5 * Math.sin(v * 7.2 + n * 4.1);
        rgb = band < 0.5 ? lerpRgb(cBase, cMid, band * 2) : lerpRgb(cMid, cAcc, (band - 0.5) * 2);
      } else if (planet.kind === 'volcanic') {
        rgb = Math.abs(n - 0.52) < 0.062 ? cAcc : lerpRgb(cBase, cMid, n * 1.25);
      } else if (planet.kind === 'ocean') {
        const cloud = fbm2D(u * 3.6 + 11, v * 3.6 - 3, seed + 511, 3);
        rgb = n > 0.54 ? lerpRgb(cMid, cAcc, (n - 0.54) * 2.5) : lerpRgb(cBase, cMid, n * 1.65);
        if (cloud > 0.6) rgb = lerpRgb(rgb, [238, 250, 255], (cloud - 0.6) * 2.2);
      } else if (planet.kind === 'ice') {
        rgb = Math.abs(n - 0.48) < 0.045 ? cAcc : lerpRgb(cBase, cMid, n * 1.35);
      } else if (planet.kind === 'monolith') {
        rgb = (Math.abs(Math.sin(u * 8)) < 0.085 || Math.abs(Math.sin(v * 8)) < 0.085) ? cAcc : lerpRgb(cBase, cMid, n);
      } else {
        const rim = Math.pow(1 - dz, 2.1);
        rgb = lerpRgb(cBase, rim > 0.42 ? cAcc : cMid, rim * 1.2);
      }

      let shade = 1;
      if (planet.kind !== 'singularity') {
        shade = 0.16 + 0.96 * Math.max(0, dx * nlx + dy * nly + dz * nlz);
        if (planet.kind === 'volcanic' && Math.abs(n - 0.52) < 0.062) shade = Math.max(shade, 0.94);
      }
      const fres = Math.pow(1 - dz, 2.8) * (planet.kind === 'singularity' ? 0.95 : 0.68);
      const alpha = d2 > 0.94 ? Math.max(0, (1 - d2) / 0.06) : 1;
      const idx = (py * size + px) * 4;
      data[idx] = Math.min(255, Math.round(rgb[0] * shade + cAtmo[0] * fres));
      data[idx + 1] = Math.min(255, Math.round(rgb[1] * shade + cAtmo[1] * fres));
      data[idx + 2] = Math.min(255, Math.round(rgb[2] * shade + cAtmo[2] * fres));
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

function bakeAsteroidSprite(radius, seed) {
  const r = Math.ceil(radius * 2);
  const size = (r + 4) * 2;
  const off = document.createElement('canvas');
  off.width = size; off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;
  const cx = size / 2;
  const rockDark = [24, 32, 48];
  const rockMid = [82, 96, 122];
  const rockLight = [168, 182, 206];
  const warmRim = [255, 214, 148];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / r;
      const dy = (py - cx) / r;
      const ang = Math.atan2(dy, dx);
      const lump = 0.78 + 0.15 * Math.cos(ang * 3 + seed) + 0.09 * Math.sin(ang * 5 - seed * 1.7) + 0.06 * fbm2D(Math.cos(ang) * 2.2 + 3, Math.sin(ang) * 2.2 + 3, seed, 2);
      const d = Math.hypot(dx, dy) / lump;
      if (d > 1.0) continue;
      const dz = Math.sqrt(Math.max(0, 1 - d * d));
      const crater = fbm2D(dx * 4.2 + 5, dy * 4.2 + 5, seed + 17, 3);
      const ndl = Math.max(0, -dx * 0.65 - dy * 0.5 + dz * 0.56);
      const shade = (0.2 + 0.9 * ndl) * (crater < 0.36 ? 0.52 : 1.0);
      let rgb = crater > 0.56 ? lerpRgb(rockMid, rockLight, (crater - 0.56) * 2.2) : lerpRgb(rockDark, rockMid, crater * 1.8);
      if (ndl > 0.66) rgb = lerpRgb(rgb, warmRim, Math.min(1, (ndl - 0.66) * 2.1));
      const alpha = d > 0.97 ? Math.max(0, (1 - d) / 0.03) : 1;
      const idx = (py * size + px) * 4;
      data[idx] = Math.min(255, Math.round(rgb[0] * shade));
      data[idx + 1] = Math.min(255, Math.round(rgb[1] * shade));
      data[idx + 2] = Math.min(255, Math.round(rgb[2] * shade));
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

function bakeTerrainTexture(biome, seed, width = 256, height = 128) {
  const off = document.createElement('canvas');
  off.width = width; off.height = height;
  const octx = off.getContext('2d');
  const img = octx.createImageData(width, height);
  const data = img.data;
  const cTop = hexToRgb(biome.groundTop);
  const cMid = hexToRgb(biome.midHill);
  const cDeep = hexToRgb(biome.groundDeep);
  const cGlow = hexToRgb(biome.glowColor);

  for (let py = 0; py < height; py++) {
    const ny = py / height;
    for (let px = 0; px < width; px++) {
      const nx = px / width;
      const grain = fbm2D(nx * 14 + 3, ny * 8 + 1, seed + 211, 3);
      const strata = 0.5 + 0.5 * Math.sin((ny + Math.sin(nx * Math.PI * 4 + grain * 2.4) * 0.08) * 28);
      const pit = fbm2D(nx * 7 + 11, ny * 6 + 5, seed + 613, 2) < 0.34 ? 0.68 : 1.0;
      let rgb = ny < 0.35 ? lerpRgb(cTop, cMid, ny / 0.35) : lerpRgb(cMid, cDeep, (ny - 0.35) / 0.65);
      rgb = lerpRgb(rgb, cTop, strata * 0.28);
      if (grain > 0.68 && ny > 0.12 && ny < 0.72) rgb = lerpRgb(rgb, cGlow, (grain - 0.68) * 1.15);
      const shade = (0.72 + grain * 0.45) * pit;
      const idx = (py * width + px) * 4;
      data[idx] = Math.min(255, Math.round(rgb[0] * shade));
      data[idx + 1] = Math.min(255, Math.round(rgb[1] * shade));
      data[idx + 2] = Math.min(255, Math.round(rgb[2] * shade));
      data[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}
