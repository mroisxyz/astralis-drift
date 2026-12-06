// Kepler Nocturne V3 — Procedural offscreen 3D planet, asteroid, and volumetric nebula baker

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function lerpRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

// Bake a rich domain-warped volumetric cosmic nebula backdrop (eliminates dead black space)
function bakeNebulaBackdrop(seed, width = 320, height = 180) {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  const img = octx.createImageData(width, height);
  const data = img.data;

  const deepVoid = [5, 9, 20];
  const tealNeb = [16, 86, 108];
  const indigoNeb = [34, 42, 104];
  const violetNeb = [92, 48, 138];
  const amberNeb = [168, 86, 44];

  for (let py = 0; py < height; py++) {
    const ny = py / height;
    for (let px = 0; px < width; px++) {
      const nx = px / width;
      const wx = fbm2D(nx * 3.2 + 2.1, ny * 2.4 + 0.7, seed + 19, 3);
      const wy = fbm2D(nx * 3.2 + 7.4, ny * 2.4 + 5.3, seed + 43, 3);
      const cloudA = fbm2D(nx * 3.8 + wx * 1.4, ny * 2.6 + wy * 1.4, seed + 89, 4);
      const cloudB = fbm2D(nx * 4.5 - wy * 1.2 + 6, ny * 3.2 + wx * 1.2, seed + 131, 4);
      const filament = Math.max(0, 1 - Math.abs(cloudA - 0.52) * 5.2);

      let rgb = deepVoid.slice();
      const tIndigo = Math.max(0, (cloudA - 0.34) * 1.45);
      const tTeal = Math.max(0, (cloudB - 0.42) * 1.55);
      const tViolet = Math.max(0, (cloudA * cloudB - 0.22) * 2.3);
      const tAmber = filament * Math.max(0, cloudB - 0.44) * 1.7;

      rgb = lerpRgb(rgb, indigoNeb, Math.min(0.82, tIndigo));
      rgb = lerpRgb(rgb, tealNeb, Math.min(0.68, tTeal));
      rgb = lerpRgb(rgb, violetNeb, Math.min(0.62, tViolet));
      rgb = lerpRgb(rgb, amberNeb, Math.min(0.55, tAmber));

      const idx = (py * width + px) * 4;
      data[idx] = rgb[0];
      data[idx + 1] = rgb[1];
      data[idx + 2] = rgb[2];
      data[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

// Bake 3D-shaded spherical planet sprite with star-aligned terminator & atmospheric Fresnel glow
function bakePlanetSprite(planet, seed) {
  const r = Math.ceil(planet.radius);
  const pad = 4;
  const size = (r + pad) * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;

  const cBase = hexToRgb(planet.baseColor);
  const cMid = hexToRgb(planet.midColor);
  const cAcc = hexToRgb(planet.accentColor);
  const cAtmo = hexToRgb(planet.atmoColor);

  const dist = Math.hypot(planet.x, planet.y) || 1;
  const lx = -planet.x / dist;
  const ly = -planet.y / dist;
  const lz = 0.56;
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
      const u = Math.atan2(dx, dz) * 1.65;
      const v = Math.asin(Math.max(-1, Math.min(1, dy))) * 1.65;
      const n = fbm2D(u * 2.3 + 4, v * 2.3 + 4, seed + planet.id * 97, 4);

      let rgb;
      if (planet.kind === 'ringed') {
        const band = 0.5 + 0.5 * Math.sin(v * 7.2 + n * 4.1);
        rgb = band < 0.5 ? lerpRgb(cBase, cMid, band * 2) : lerpRgb(cMid, cAcc, (band - 0.5) * 2);
      } else if (planet.kind === 'volcanic') {
        const crack = Math.abs(n - 0.52);
        rgb = crack < 0.062 ? cAcc : lerpRgb(cBase, cMid, n * 1.25);
      } else if (planet.kind === 'ocean') {
        const cloud = fbm2D(u * 3.6 + 11, v * 3.6 - 3, seed + 511, 3);
        rgb = n > 0.54 ? lerpRgb(cMid, cAcc, (n - 0.54) * 2.5) : lerpRgb(cBase, cMid, n * 1.65);
        if (cloud > 0.6) rgb = lerpRgb(rgb, [238, 250, 255], (cloud - 0.6) * 2.2);
      } else if (planet.kind === 'ice') {
        const ridge = Math.abs(n - 0.48);
        rgb = ridge < 0.045 ? cAcc : lerpRgb(cBase, cMid, n * 1.35);
      } else if (planet.kind === 'monolith') {
        const grid = Math.abs(Math.sin(u * 8)) < 0.085 || Math.abs(Math.sin(v * 8)) < 0.085;
        rgb = grid ? cAcc : lerpRgb(cBase, cMid, n);
      } else {
        const rim = Math.pow(1 - dz, 2.1);
        rgb = lerpRgb(cBase, rim > 0.42 ? cAcc : cMid, rim * 1.2);
      }

      let shade = 1;
      if (planet.kind !== 'singularity') {
        const ndl = dx * nlx + dy * nly + dz * nlz;
        shade = 0.18 + 0.94 * Math.max(0, ndl);
        if (planet.kind === 'volcanic' && Math.abs(n - 0.52) < 0.062) {
          shade = Math.max(shade, 0.92);
        }
      }
      const fresnel = Math.pow(1 - dz, 2.8) * (planet.kind === 'singularity' ? 0.95 : 0.68);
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
}

// Bake a razor-sharp 2x-supersampled faceted 3D asteroid sprite with craters & golden starlight rim
function bakeAsteroidSprite(radius, seed) {
  const scale = 2;
  const r = Math.ceil(radius * scale);
  const pad = 4;
  const size = (r + pad) * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const img = octx.createImageData(size, size);
  const data = img.data;
  const cx = size / 2;
  const cy = size / 2;

  const rockDark = [24, 32, 48];
  const rockMid = [82, 96, 122];
  const rockLight = [168, 182, 206];
  const warmRim = [255, 214, 148];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - cx) / r;
      const dy = (py - cy) / r;
      const ang = Math.atan2(dy, dx);
      // Faceted rocky silhouette using quantized angular harmonics
      const lump =
        0.78 +
        0.15 * Math.cos(ang * 3 + seed) +
        0.09 * Math.sin(ang * 5 - seed * 1.7) +
        0.06 * fbm2D(Math.cos(ang) * 2.2 + 3, Math.sin(ang) * 2.2 + 3, seed, 2);
      const d = Math.hypot(dx, dy) / lump;
      if (d > 1.0) continue;

      const dz = Math.sqrt(Math.max(0, 1 - d * d));
      const crater = fbm2D(dx * 4.2 + 5, dy * 4.2 + 5, seed + 17, 3);
      const pit = crater < 0.36 ? 0.52 : 1.0;
      const ndl = Math.max(0, -dx * 0.65 - dy * 0.5 + dz * 0.56);
      const shade = (0.2 + 0.9 * ndl) * pit;
      let rgb = crater > 0.56 ? lerpRgb(rockMid, rockLight, (crater - 0.56) * 2.2) : lerpRgb(rockDark, rockMid, crater * 1.8);
      if (ndl > 0.66) rgb = lerpRgb(rgb, warmRim, Math.min(1, (ndl - 0.66) * 2.1));

      // Crisp 1-pixel rim edge instead of blurry feathering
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
