// Seasonal 3D Christmas scene & street illumination for Vitoria-Gasteiz (Dec 1 – Jan 7).
// Includes: rotating Ferris wheel (Noria) & vintage carousel (Tiovivo) in Virgen Blanca,
// giant illuminated Christmas tree in Plaza de España, and overhead luminous arches along
// the main commercial streets (Dato, Postas, Prado, Fueros, Independencia, San Prudencio, General Álava).
import * as T from './lib/three.module.min.js';

const { PI, cos, sin, hypot, atan2, max, min } = Math;

export function isChristmasSeason(dayInput) {
  let month = 0, day = 0;
  if (typeof dayInput === 'string' && /^\d{8}$/.test(dayInput)) {
    month = Number(dayInput.slice(4, 6));
    day = Number(dayInput.slice(6, 8));
  } else if (dayInput instanceof Date && !Number.isNaN(dayInput.getTime())) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', month: '2-digit', day: '2-digit' }).formatToParts(dayInput);
    month = Number(parts.find(p => p.type === 'month')?.value || 0);
    day = Number(parts.find(p => p.type === 'day')?.value || 0);
  } else {
    return isChristmasSeason(new Date());
  }
  return month === 12 || (month === 1 && day >= 1 && day <= 7);
}

// Verified main commercial street segments from public/data/names-vg.json (x, z in metres).
export const CHRISTMAS_STREETS = [
  { name: 'Calle Eduardo Dato', width: 11.4, step: 26, pts: [[218, 462], [197, 902]] },
  { name: 'Calle Postas', width: 11.4, step: 26, pts: [[186, 440], [388, 463], [548, 488]] },
  { name: 'Calle Prado', width: 10.6, step: 24, pts: [[72, 437], [-94, 477]] },
  { name: 'Calle Fueros', width: 11.0, step: 26, pts: [[451, 426], [433, 554], [404, 744], [382, 886]] },
  { name: 'Calle Independencia', width: 11.2, step: 25, pts: [[332, 468], [416, 552]] },
  { name: 'Calle Independencia Sur', width: 11.2, step: 25, pts: [[442, 574], [512, 639]] },
  { name: 'Calle San Prudencio', width: 10.6, step: 26, pts: [[66, 641], [398, 678]] },
  { name: 'Calle General Álava', width: 11.2, step: 26, pts: [[84, 529], [230, 560], [372, 574]] }
];

// Plaza landmark anchor coordinates (verified collision-free on city.json footprints).
export const CHRISTMAS_SPOTS = {
  noria: { x: 117, z: 412, yaw: 0.22 },
  tiovivo: { x: 148, z: 414 },
  tree: { x: 208, z: 392 }
};

function makeGlowTexture(inner = 'rgba(255,244,196,0.95)', mid = 'rgba(255,196,86,0.38)') {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function buildNoria(glowMatWarm, glowMatGold, glowTex) {
  const { x, z, yaw } = CHRISTMAS_SPOTS.noria;
  const group = new T.Group();
  group.name = 'christmas-noria';
  group.position.set(x, 0, z);
  group.rotation.y = yaw;

  const whiteMat = new T.MeshLambertMaterial({ color: '#f9f6ee' });
  const goldMat = new T.MeshLambertMaterial({ color: '#e2a93b' });
  const redMat = new T.MeshLambertMaterial({ color: '#d43f4a' });
  const deckMat = new T.MeshLambertMaterial({ color: '#6b4735' });
  const cabinColors = ['#e0434e', '#f2b63d', '#25b592', '#3a88d8'];

  // Boarding deck + festive entrance trim
  const base = new T.Mesh(new T.BoxGeometry(10.8, 0.7, 6.2), deckMat);
  base.position.y = 0.35;
  group.add(base);
  const trim = new T.Mesh(new T.BoxGeometry(11.1, 0.25, 6.5), redMat);
  trim.position.y = 0.78;
  group.add(trim);

  // Twin A-frame support legs
  const hubY = 12.2, R = 8.8;
  const legGeo = new T.CylinderGeometry(0.22, 0.32, 13.0, 6);
  for (const side of [-1, 1]) {
    for (const spread of [-1, 1]) {
      const leg = new T.Mesh(legGeo, whiteMat);
      leg.position.set(spread * 2.35, 6.4, side * 1.85);
      leg.rotation.z = spread * 0.34;
      group.add(leg);
    }
    const cross = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 5.8, 6), goldMat);
    cross.rotation.z = PI / 2;
    cross.position.set(0, 5.2, side * 1.85);
    group.add(cross);
  }
  // Axle
  const axle = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 4.2, 10), goldMat);
  axle.rotation.x = PI / 2;
  axle.position.y = hubY;
  group.add(axle);

  // Rotating wheel pivot
  const wheel = new T.Group();
  wheel.position.y = hubY;
  group.add(wheel);

  // Dual structural rims
  const rimGeo = new T.TorusGeometry(R, 0.2, 8, 36);
  const innerRimGeo = new T.TorusGeometry(R * 0.62, 0.12, 6, 30);
  for (const side of [-1.15, 1.15]) {
    const rim = new T.Mesh(rimGeo, whiteMat);
    rim.position.z = side;
    wheel.add(rim);
    const inner = new T.Mesh(innerRimGeo, goldMat);
    inner.position.z = side;
    wheel.add(inner);
  }

  // Glowing center hub medallions
  for (const side of [-1.45, 1.45]) {
    const hub = new T.Mesh(new T.OctahedronGeometry(1.15, 0), glowMatGold);
    hub.scale.set(1, 1, 0.35);
    hub.position.z = side;
    wheel.add(hub);
  }

  // 12 radial spokes + 12 counter-rotating gondolas + 24 luminous rim bulbs
  const spokeGeo = new T.CylinderGeometry(0.08, 0.08, R * 2, 5);
  const barGeo = new T.CylinderGeometry(0.09, 0.09, 2.35, 5);
  const cabinRoofGeo = new T.ConeGeometry(0.82, 0.55, 6);
  const cabinBodyGeo = new T.CylinderGeometry(0.72, 0.62, 1.15, 6);
  const bulbGeo = new T.SphereGeometry(0.24, 6, 6);
  const cabinPivots = [];
  const cabinMats = cabinColors.map(c => new T.MeshLambertMaterial({ color: c }));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI;
    for (const side of [-1.15, 1.15]) {
      const sp = new T.Mesh(spokeGeo, whiteMat);
      sp.rotation.z = a;
      sp.position.z = side;
      wheel.add(sp);
    }
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const cx = cos(a) * R, cy = sin(a) * R;
    const bar = new T.Mesh(barGeo, goldMat);
    bar.rotation.x = PI / 2;
    bar.position.set(cx, cy, 0);
    wheel.add(bar);

    const piv = new T.Group();
    piv.position.set(cx, cy, 0);
    const body = new T.Mesh(cabinBodyGeo, cabinMats[i % cabinMats.length]);
    body.position.y = -0.95;
    const win = new T.Mesh(new T.CylinderGeometry(0.75, 0.72, 0.42, 6), glowMatWarm);
    win.position.y = -0.78;
    const roof = new T.Mesh(cabinRoofGeo, whiteMat);
    roof.position.y = -0.18;
    piv.add(body, win, roof);
    wheel.add(piv);
    cabinPivots.push(piv);
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    const mat = i % 2 ? glowMatGold : glowMatWarm;
    for (const side of [-1.34, 1.34]) {
      const b = new T.Mesh(bulbGeo, mat);
      b.position.set(cos(a) * (R + 0.15), sin(a) * (R + 0.15), side);
      wheel.add(b);
    }
  }

  let groundGlow = null;
  if (glowTex) {
    groundGlow = new T.Mesh(
      new T.PlaneGeometry(24, 24),
      new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending })
    );
    groundGlow.rotation.x = -PI / 2;
    groundGlow.position.y = 0.24;
    group.add(groundGlow);
  }

  return { group, wheel, cabinPivots, groundGlow };
}

function buildTiovivo(glowMatWarm, glowMatGold, glowTex) {
  const { x, z } = CHRISTMAS_SPOTS.tiovivo;
  const group = new T.Group();
  group.name = 'christmas-tiovivo';
  group.position.set(x, 0, z);

  const creamMat = new T.MeshLambertMaterial({ color: '#fbf3de' });
  const redMat = new T.MeshLambertMaterial({ color: '#cf3844' });
  const goldMat = new T.MeshLambertMaterial({ color: '#e6ae3a' });
  const woodMat = new T.MeshLambertMaterial({ color: '#925b38' });

  // Stepped circular base
  const step = new T.Mesh(new T.CylinderGeometry(5.5, 5.8, 0.45, 20), redMat);
  step.position.y = 0.225;
  const deck = new T.Mesh(new T.CylinderGeometry(5.1, 5.1, 0.35, 20), woodMat);
  deck.position.y = 0.62;
  group.add(step, deck);

  // Rotating carousel assembly
  const spinner = new T.Group();
  group.add(spinner);

  // Central ornate column
  const col = new T.Mesh(new T.CylinderGeometry(0.95, 1.15, 4.1, 12), creamMat);
  col.position.y = 2.8;
  const colBand = new T.Mesh(new T.CylinderGeometry(1.04, 1.04, 0.65, 12), goldMat);
  colBand.position.y = 3.2;
  spinner.add(col, colBand);

  // Striped conical tent roof (12 alternating red & cream panels via two offset 6-segment cones / ring)
  const canopyBaseY = 4.65;
  const canopy = new T.Mesh(new T.ConeGeometry(5.45, 2.45, 12), creamMat);
  canopy.position.y = canopyBaseY + 1.22;
  spinner.add(canopy);
  // Alternating red stripes overlaying the canopy
  const stripeGeo = new T.CylinderGeometry(0.18, 1.45, 2.48, 3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const stripe = new T.Mesh(stripeGeo, redMat);
    stripe.position.set(cos(a) * 2.55, canopyBaseY + 1.2, sin(a) * 2.55);
    stripe.rotation.y = -a + PI / 2;
    stripe.rotation.x = 0.94;
    stripe.scale.set(0.92, 1, 0.22);
    spinner.add(stripe);
  }
  // Scalloped eaves valance + golden finial
  const valance = new T.Mesh(new T.CylinderGeometry(5.42, 5.42, 0.45, 20, 1, true), redMat);
  valance.material.side = T.DoubleSide;
  valance.position.y = canopyBaseY - 0.15;
  const finial = new T.Mesh(new T.OctahedronGeometry(0.55, 0), glowMatGold);
  finial.position.y = canopyBaseY + 2.75;
  spinner.add(valance, finial);

  // 12 warm fairy bulbs around the eaves
  const bulbGeo = new T.SphereGeometry(0.2, 6, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    const bulb = new T.Mesh(bulbGeo, i % 2 ? glowMatGold : glowMatWarm);
    bulb.position.set(cos(a) * 5.48, canopyBaseY - 0.34, sin(a) * 5.48);
    spinner.add(bulb);
  }

  // 8 vertical brass poles + miniature horses gently bobbing
  const poleGeo = new T.CylinderGeometry(0.06, 0.06, 3.85, 5);
  const horseBodyGeo = new T.BoxGeometry(0.45, 0.42, 1.05);
  const horseHeadGeo = new T.BoxGeometry(0.32, 0.55, 0.35);
  const horseMats = [
    new T.MeshLambertMaterial({ color: '#fff8ea' }),
    new T.MeshLambertMaterial({ color: '#d87a42' }),
    new T.MeshLambertMaterial({ color: '#3b88b8' }),
    new T.MeshLambertMaterial({ color: '#e6b23e' })
  ];
  const horses = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const r = 3.55;
    const px = cos(a) * r, pz = sin(a) * r;
    const pole = new T.Mesh(poleGeo, goldMat);
    pole.position.set(px, 2.7, pz);
    spinner.add(pole);

    const hGroup = new T.Group();
    hGroup.position.set(px, 1.85, pz);
    hGroup.rotation.y = -a;
    const body = new T.Mesh(horseBodyGeo, horseMats[i % horseMats.length]);
    const head = new T.Mesh(horseHeadGeo, horseMats[i % horseMats.length]);
    head.position.set(0, 0.34, 0.42);
    head.rotation.x = -0.3;
    hGroup.add(body, head);
    spinner.add(hGroup);
    horses.push({ node: hGroup, phase: i * 0.9 });
  }

  let groundGlow = null;
  if (glowTex) {
    groundGlow = new T.Mesh(
      new T.PlaneGeometry(16, 16),
      new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending })
    );
    groundGlow.rotation.x = -PI / 2;
    groundGlow.position.y = 0.23;
    group.add(groundGlow);
  }

  return { group, spinner, horses, groundGlow };
}

function buildChristmasTree(glowMatWarm, glowMatGold, glowMatRed, glowMatMint, glowTex) {
  const { x, z } = CHRISTMAS_SPOTS.tree;
  const group = new T.Group();
  group.name = 'christmas-tree';
  group.position.set(x, 0, z);

  // Decorative base plinth & fence ring
  const plinth = new T.Mesh(new T.CylinderGeometry(3.4, 3.8, 1.0, 12), new T.MeshLambertMaterial({ color: '#8f333a' }));
  plinth.position.y = 0.5;
  const plinthRim = new T.Mesh(new T.CylinderGeometry(3.55, 3.55, 0.24, 12), new T.MeshLambertMaterial({ color: '#e6b244' }));
  plinthRim.position.y = 1.08;
  group.add(plinth, plinthRim);

  // 5 layered sculpted emerald pine tiers (total tree height ~19.5 m)
  const tiers = [
    { y: 4.1, r: 5.5, h: 6.2, col: '#165a3c' },
    { y: 7.4, r: 4.65, h: 5.5, col: '#1b6b48' },
    { y: 10.6, r: 3.75, h: 4.9, col: '#186342' },
    { y: 13.5, r: 2.8, h: 4.2, col: '#1f7750' },
    { y: 16.3, r: 1.85, h: 4.0, col: '#24855a' }
  ];
  for (const t of tiers) {
    const cone = new T.Mesh(new T.ConeGeometry(t.r, t.h, 12), new T.MeshLambertMaterial({ color: t.col, flatShading: true }));
    cone.position.y = t.y;
    group.add(cone);
  }

  // Spiral luminous golden garland (batched InstancedMesh spheres tracing 6 ascending coils)
  const coilCount = 132;
  const coilGeo = new T.SphereGeometry(0.17, 5, 5);
  const coilMesh = new T.InstancedMesh(coilGeo, glowMatWarm, coilCount);
  const dummy = new T.Object3D();
  for (let i = 0; i < coilCount; i++) {
    const u = i / (coilCount - 1);
    const y = 1.6 + u * 16.6;
    const rad = (5.45 * (1 - u * 0.88)) + 0.14;
    const ang = u * PI * 2 * 6.5;
    dummy.position.set(cos(ang) * rad, y, sin(ang) * rad);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    coilMesh.setMatrixAt(i, dummy.matrix);
  }
  coilMesh.instanceMatrix.needsUpdate = true;
  group.add(coilMesh);

  // 42 glowing ornaments (gold, ruby red, emerald mint)
  const baubleGeo = new T.SphereGeometry(0.32, 7, 7);
  const baubleMats = [glowMatRed, glowMatGold, glowMatMint];
  const baubleLists = [[], [], []];
  for (let i = 0; i < 42; i++) {
    const u = (i + 0.5) / 42;
    const y = 2.0 + u * 15.2;
    const rad = (5.3 * (1 - u * 0.86)) + 0.18;
    const ang = i * 2.39996; // golden angle distribution
    baubleLists[i % 3].push([cos(ang) * rad, y, sin(ang) * rad]);
  }
  baubleLists.forEach((pts, idx) => {
    const inst = new T.InstancedMesh(baubleGeo, baubleMats[idx], pts.length);
    pts.forEach(([px, py, pz], j) => {
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(j, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  });

  // Top 3D golden Star of Bethlehem (crossed octahedra)
  const starGroup = new T.Group();
  starGroup.position.y = 19.2;
  const s1 = new T.Mesh(new T.OctahedronGeometry(1.15, 0), glowMatGold);
  s1.scale.set(0.42, 1.35, 0.42);
  const s2 = new T.Mesh(new T.OctahedronGeometry(1.15, 0), glowMatGold);
  s2.scale.set(1.25, 0.38, 0.42);
  const s3 = new T.Mesh(new T.OctahedronGeometry(0.8, 0), glowMatWarm);
  starGroup.add(s1, s2, s3);
  group.add(starGroup);

  let starHalo = null, groundGlow = null;
  if (glowTex) {
    starHalo = new T.Sprite(new T.SpriteMaterial({
      map: glowTex, color: '#ffe58c', transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending
    }));
    starHalo.position.y = 19.2;
    starHalo.scale.set(8.5, 8.5, 1);
    group.add(starHalo);

    groundGlow = new T.Mesh(
      new T.PlaneGeometry(24, 24),
      new T.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending })
    );
    groundGlow.rotation.x = -PI / 2;
    groundGlow.position.y = 0.25;
    group.add(groundGlow);
  }

  return { group, starGroup, starHalo, groundGlow };
}

function buildStreetLights(glowMatGold, glowMatWarm, glowMatIce) {
  const group = new T.Group();
  group.name = 'christmas-streets';

  // Sample arch placements evenly along each commercial street centerline
  const arches = [];
  for (const st of CHRISTMAS_STREETS) {
    for (let s = 0; s < st.pts.length - 1; s++) {
      const [x0, z0] = st.pts[s], [x1, z1] = st.pts[s + 1];
      const len = hypot(x1 - x0, z1 - z0);
      if (len < 16) continue;
      const count = max(2, Math.floor(len / st.step));
      const yaw = atan2(x1 - x0, z1 - z0);
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        arches.push({
          x: x0 + (x1 - x0) * u,
          z: z0 + (z1 - z0) * u,
          yaw,
          span: st.width
        });
      }
    }
  }

  // Batched InstancedMeshes across all ~80 street arches (just 3 draw calls total!)
  const archBeadsPerSpan = 11;
  const dropsPerSpan = 7;
  const beadMesh = new T.InstancedMesh(new T.SphereGeometry(0.24, 5, 5), glowMatGold, arches.length * archBeadsPerSpan);
  const dropMesh = new T.InstancedMesh(new T.CylinderGeometry(0.06, 0.04, 1.0, 4), glowMatIce, arches.length * dropsPerSpan);
  const starMesh = new T.InstancedMesh(new T.OctahedronGeometry(0.58, 0), glowMatWarm, arches.length);

  const dummy = new T.Object3D();
  let bIdx = 0, dIdx = 0;

  arches.forEach((a, idx) => {
    // Street perpendicular vector (spans across facades)
    const px = cos(a.yaw), pz = -sin(a.yaw);
    const half = a.span * 0.5;

    // Glowing overhead catenary arch (y = 8.4 m at sides rising to 10.1 m at apex)
    for (let j = 0; j < archBeadsPerSpan; j++) {
      const t = (j / (archBeadsPerSpan - 1)) * 2 - 1; // -1 .. +1
      const y = 10.1 - t * t * 1.65;
      dummy.position.set(a.x + px * half * t, y, a.z + pz * half * t);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(j === 5 ? 1.35 : 1);
      dummy.updateMatrix();
      beadMesh.setMatrixAt(bIdx++, dummy.matrix);
    }

    // Hanging vertical icicle/curtain light strands underneath each arch
    for (let j = 0; j < dropsPerSpan; j++) {
      const t = ((j + 0.5) / dropsPerSpan) * 2 - 1;
      const archY = 10.1 - t * t * 1.65;
      const dropLen = 1.15 + (1 - Math.abs(t)) * 0.95;
      dummy.position.set(a.x + px * half * 0.86 * t, archY - dropLen * 0.5, a.z + pz * half * 0.86 * t);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, dropLen, 1);
      dummy.updateMatrix();
      dropMesh.setMatrixAt(dIdx++, dummy.matrix);
    }

    // Luminous starburst medallion at the apex of every arch
    dummy.position.set(a.x, 9.75, a.z);
    dummy.rotation.set(0, a.yaw, PI / 4);
    dummy.scale.set(1, 1, 0.35);
    dummy.updateMatrix();
    starMesh.setMatrixAt(idx, dummy.matrix);
  });

  beadMesh.instanceMatrix.needsUpdate = true;
  dropMesh.instanceMatrix.needsUpdate = true;
  starMesh.instanceMatrix.needsUpdate = true;
  group.add(beadMesh, dropMesh, starMesh);

  return { group, archCount: arches.length };
}

export function mountChristmas(scene, dayStr, isVitoria = true) {
  if (!isVitoria || !isChristmasSeason(dayStr)) return null;

  const root = new T.Group();
  root.name = 'christmas-vg';

  const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Shared unlit emissive-style light materials modulated dynamically by skyLevel (day vs night)
  const glowMatWarm = new T.MeshBasicMaterial({ color: '#fff2c4' });
  const glowMatGold = new T.MeshBasicMaterial({ color: '#ffd35c' });
  const glowMatRed = new T.MeshBasicMaterial({ color: '#ff5263' });
  const glowMatMint = new T.MeshBasicMaterial({ color: '#58f0c2' });
  const glowMatIce = new T.MeshBasicMaterial({ color: '#bfefff' });
  const glowTex = makeGlowTexture();

  const noria = buildNoria(glowMatWarm, glowMatGold, glowTex);
  const tiovivo = buildTiovivo(glowMatWarm, glowMatGold, glowTex);
  const tree = buildChristmasTree(glowMatWarm, glowMatGold, glowMatRed, glowMatMint, glowTex);
  const streets = buildStreetLights(glowMatGold, glowMatWarm, glowMatIce);

  root.add(noria.group, tiovivo.group, tree.group, streets.group);
  scene.add(root);

  const dayWarm = new T.Color('#ede2bc'), nightWarm = new T.Color('#fff9dc');
  const dayGold = new T.Color('#dfb048'), nightGold = new T.Color('#ffe066');
  const dayIce = new T.Color('#c5dfe8'), nightIce = new T.Color('#a6f4ff');
  const dayRed = new T.Color('#cf4452'), nightRed = new T.Color('#ff5468');
  const dayMint = new T.Color('#3db894'), nightMint = new T.Color('#5ef7ca');

  function update(t = 0, skyLevel = 0.5) {
    const night = max(0, min(1, 1 - skyLevel * 1.15));
    const twinkleA = reducedMotion ? 0.5 : 0.5 + 0.5 * sin(t * 2.4);
    const twinkleB = reducedMotion ? 0.5 : 0.5 + 0.5 * sin(t * 3.1 + 1.7);

    // Animate Ferris wheel (keeping gondolas upright) & vintage carousel + bobbing horses
    if (!reducedMotion) {
      const wheelAngle = t * 0.16;
      noria.wheel.rotation.z = wheelAngle;
      for (const piv of noria.cabinPivots) piv.rotation.z = -wheelAngle;

      tiovivo.spinner.rotation.y = t * 0.42;
      for (const h of tiovivo.horses) h.node.position.y = 1.85 + sin(t * 2.8 + h.phase) * 0.24;

      tree.starGroup.rotation.y = t * 0.55;
    }

    // Modulate brightness & nocturnal glow halos smoothly between daylight and night
    glowMatWarm.color.copy(dayWarm).lerp(nightWarm, min(1, night * 0.85 + twinkleA * 0.15 * night));
    glowMatGold.color.copy(dayGold).lerp(nightGold, min(1, night * 0.82 + twinkleB * 0.18 * night));
    glowMatIce.color.copy(dayIce).lerp(nightIce, min(1, night * 0.85 + twinkleA * 0.15 * night));
    glowMatRed.color.copy(dayRed).lerp(nightRed, night);
    glowMatMint.color.copy(dayMint).lerp(nightMint, night);

    const haloOp = 0.16 + night * (0.72 + twinkleA * 0.12);
    if (tree.starHalo) {
      tree.starHalo.material.opacity = haloOp;
      const sc = 6.2 + night * 4.4 + twinkleA * 0.8 * night;
      tree.starHalo.scale.set(sc, sc, 1);
    }
    if (tree.groundGlow) tree.groundGlow.material.opacity = 0.06 + night * 0.52;
    if (noria.groundGlow) noria.groundGlow.material.opacity = 0.05 + night * 0.44;
    if (tiovivo.groundGlow) tiovivo.groundGlow.material.opacity = 0.05 + night * 0.42;
  }

  update(0, 0.5);

  function dispose() {
    scene.remove(root);
    root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose?.();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose?.(); m.dispose?.(); }
    });
    glowTex?.dispose?.();
  }

  return { root, archCount: streets.archCount, update, dispose };
}
