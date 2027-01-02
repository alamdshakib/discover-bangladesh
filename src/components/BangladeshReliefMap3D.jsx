import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { geoMercator, geoPath } from 'd3-geo';
import { Minus, Mountain, Navigation, Plus, RotateCcw } from 'lucide-react';
import bangladeshDivisions from '@data/bangladeshDivisions.json';
import { gsap, MEDIA } from '@animations';
import { formatCoordinates, haversineKm } from '@utils';

const PROJ_W = 10.6;
const PROJ_H = 12.8;
const SLAB_BASE_Y = -0.34;
const BORDER_LIFT = 0.016;
const GRID_X = 144;
const GRID_Z = 172;
const MAX_ELEV = 1.48;

const DEFAULT_CAMERA = {
  theta: -0.22,
  phi: 0.92,
  radius: 14.2,
  lookX: 0,
  lookY: 0.15,
  lookZ: 0.15,
};

const ENTRANCE_START_CAMERA = {
  theta: -0.34,
  phi: 0.46,
  radius: 15.6,
  lookX: 0,
  lookY: 0.15,
  lookZ: 0.15,
};

// [Upgrade #1] Regional camera fly-to presets for category filters
const CATEGORY_CAMERA_PRESETS = {
  Hills: { theta: -0.52, phi: 0.84, radius: 10.6, lookX: 2.35, lookY: 0.42, lookZ: 0.65 },
  Sea: { theta: -0.34, phi: 0.86, radius: 10.8, lookX: 1.65, lookY: 0.18, lookZ: 2.85 },
  Forest: { theta: 0.28, phi: 0.88, radius: 11.4, lookX: -0.75, lookY: 0.18, lookZ: 1.45 },
  Heritage: { theta: 0.18, phi: 0.82, radius: 11.6, lookX: -0.85, lookY: 0.18, lookZ: -1.15 },
};

const HUBS = {
  dhaka: { id: 'dhaka', label: 'From Dhaka', short: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  chattogram: { id: 'chattogram', label: 'From Chattogram', short: 'Chattogram', lat: 22.3569, lng: 91.7832 },
};

const PALETTES = {
  dark: {
    backdrop: 0x090a0c,
    // Sculpted matte slate / charcoal-stone terrain with studio lighting matching Light Mode clarity
    ambientColor: 0x9aa8bc,
    ambientIntensity: 0.34,
    hemiSky: 0xa8b8cc,
    hemiGround: 0x181a1e,
    hemiIntensity: 1.24,
    keyColor: 0xf8f6f0,
    keyIntensity: 2.08,
    rimColor: 0xa4c0d4,
    rimIntensity: 0.96,
    backRimColor: 0xb6c8de,
    backRimIntensity: 0.68,
    lowCol: 0x232830,
    midCol: 0x283039,
    hillCol: 0x3a4e43,
    peakCol: 0x4f6859,
    sideColor: 0x1a1f26,
    roughness: 0.8,
    metalness: 0.06,
    wallRoughness: 0.76,
    wallMetalness: 0.09,
    borderHex: 0x6b7482,
    borderOpacity: 0.78,
    arcColor: 0xeef1f5,
    arcOpacity: 0.86,
    journeyArcColor: 0x56a374,
    hubColor: 0xeef1f5,
    shadowRgba: 'rgba(21, 24, 31, 0.56)',
    castShadowOpacity: 0.44,
    isDarkStage: true,
    pinStroke: 0x12151a,
    pins: {
      Hills: 0x56a374,
      Sea: 0x52a8c2,
      Forest: 0x479c7b,
      Heritage: 0xe07e60,
    },
    pinHex: {
      Hills: '#56a374',
      Sea: '#52a8c2',
      Forest: '#479c7b',
      Heritage: '#e07e60',
    },
  },
  light: {
    backdrop: 0xefe7d9,
    ambientColor: 0xffffff,
    ambientIntensity: 0,
    hemiSky: 0xffffff,
    hemiGround: 0xd0c9bc,
    hemiIntensity: 1.18,
    keyColor: 0xfffdf8,
    keyIntensity: 1.62,
    rimColor: 0xbac7d4,
    rimIntensity: 0.56,
    backRimColor: 0xffffff,
    backRimIntensity: 0,
    lowCol: 0xfaf5ec,
    midCol: 0xede4d5,
    hillCol: 0xd0d9cc,
    peakCol: 0xb1c1ab,
    sideColor: 0xd6cbb8,
    roughness: 0.88,
    metalness: 0.02,
    wallRoughness: 0.9,
    wallMetalness: 0.04,
    borderHex: 0x241e18,
    borderOpacity: 0.28,
    arcColor: 0x241e18,
    arcOpacity: 0.72,
    journeyArcColor: 0x2d5a3d,
    hubColor: 0x241e18,
    shadowRgba: 'rgba(46, 36, 26, 0.22)',
    castShadowOpacity: 0,
    isDarkStage: false,
    pinStroke: 0xfaf5ec,
    pins: {
      Hills: 0x2d5a3d,
      Sea: 0x1d5b6e,
      Forest: 0x1e4d3b,
      Heritage: 0xa84b31,
    },
    pinHex: {
      Hills: '#2d5a3d',
      Sea: '#1d5b6e',
      Forest: '#1e4d3b',
      Heritage: '#a84b31',
    },
  },
};

// Real GeoJSON Mercator projection into XZ relief space
const projection = geoMercator().fitExtent(
  [
    [-PROJ_W / 2, -PROJ_H / 2],
    [PROJ_W / 2, PROJ_H / 2],
  ],
  bangladeshDivisions
);
const pathGen = geoPath(projection);

function projectLngLat(lng, lat) {
  const pt = projection([lng, lat]);
  return { x: pt[0], z: pt[1] };
}

function buildRingEntry(coords) {
  const pts = coords.map(([lng, lat]) => projectLngLat(lng, lat));
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  return { pts, minX, maxX, minZ, maxZ };
}

const DIVISION_FEATURES = bangladeshDivisions.features.map((feature) => {
  const { geometry, properties } = feature;
  const polyGroups =
    geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates];
  const polygons = polyGroups.map((rings) => ({
    outer: buildRingEntry(rings[0]),
    holes: rings.slice(1).map(buildRingEntry),
  }));
  const centroidPt = pathGen.centroid(feature);
  return {
    name: properties.name,
    polygons,
    centroid: { x: centroidPt[0], z: centroidPt[1] },
  };
});

const BAY_ANCHOR = projectLngLat(90.15, 21.12);

function isPointInRing(x, z, ring) {
  if (x < ring.minX || x > ring.maxX || z < ring.minZ || z > ring.maxZ) return false;
  const pts = ring.pts;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const xi = pts[i].x;
    const zi = pts[i].z;
    const xj = pts[j].x;
    const zj = pts[j].z;
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isInsideBangladesh(x, z) {
  for (let f = 0; f < DIVISION_FEATURES.length; f += 1) {
    const polys = DIVISION_FEATURES[f].polygons;
    for (let p = 0; p < polys.length; p += 1) {
      const poly = polys[p];
      if (!isPointInRing(x, z, poly.outer)) continue;
      let inHole = false;
      for (let h = 0; h < poly.holes.length; h += 1) {
        if (isPointInRing(x, z, poly.holes[h])) {
          inHole = true;
          break;
        }
      }
      if (!inHole) return true;
    }
  }
  return false;
}

function ridgePeak(x, z, cx, cz, sigmaX, sigmaZ, amp, angleRad = 0) {
  const dx0 = x - cx;
  const dz0 = z - cz;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const dx = (dx0 * c + dz0 * s) / sigmaX;
  const dz = (-dx0 * s + dz0 * c) / sigmaZ;
  return amp * Math.exp(-0.5 * (dx * dx + dz * dz));
}

// Precomputed real-coordinate landform anchors for authentic regional "ucho-nicho" elevation
const HILLS_LANDMARKS = {
  sajek: projectLngLat(92.29, 23.38),
  rangamati: projectLngLat(92.22, 22.65),
  bandarban: projectLngLat(92.34, 22.1),
  keokradong: projectLngLat(92.51, 21.95),
  khagrachari: projectLngLat(91.98, 23.12),
  sitakunda: projectLngLat(91.68, 22.62),
  sylhetNorth: projectLngLat(92.12, 25.14),
  sreemangal: projectLngLat(91.74, 24.31),
  garoHills: projectLngLat(90.08, 25.18),
  lalmai: projectLngLat(91.13, 23.42),
  madhupur: projectLngLat(90.08, 24.66),
  barind: projectLngLat(88.62, 24.78),
  delta: projectLngLat(90.15, 22.75),
};

/**
 * Authentic regional topographic elevation ("ucho-nicho" relief):
 * - Chattogram Hill Tracts: prominent sculpted highland ridges (NNW-SSE fold lines)
 * - Sylhet / Moulvibazar & Garo foothills: rolling tea-hill uplands
 * - Barind & Madhupur: gentle broad Pleistocene terraces
 * - Central & Southern delta: calm alluvial plains tapering gently to the Bay of Bengal
 */
function getElevation(x, z) {
  let elev = 0.065;

  // Southeast Chattogram Hill Tracts highland massif (tilted along Arakan-Yoma fold ~ -0.26 rad)
  elev += ridgePeak(x, z, HILLS_LANDMARKS.sajek.x, HILLS_LANDMARKS.sajek.z, 0.56, 1.05, 0.96, -0.26);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.rangamati.x, HILLS_LANDMARKS.rangamati.z, 0.65, 1.15, 0.88, -0.24);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.bandarban.x, HILLS_LANDMARKS.bandarban.z, 0.62, 1.08, 1.18, -0.22);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.keokradong.x, HILLS_LANDMARKS.keokradong.z, 0.42, 0.64, 0.68, -0.2);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.khagrachari.x, HILLS_LANDMARKS.khagrachari.z, 0.52, 0.82, 0.54, -0.25);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.sitakunda.x, HILLS_LANDMARKS.sitakunda.z, 0.34, 0.72, 0.38, -0.28);

  // Northeast Sylhet & Garo rolling tea hills
  elev += ridgePeak(x, z, HILLS_LANDMARKS.sylhetNorth.x, HILLS_LANDMARKS.sylhetNorth.z, 0.88, 0.52, 0.56, 0.14);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.sreemangal.x, HILLS_LANDMARKS.sreemangal.z, 0.62, 0.72, 0.44, -0.35);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.garoHills.x, HILLS_LANDMARKS.garoHills.z, 0.75, 0.34, 0.24, 0.05);

  // Lalmai hills, Madhupur & Barind older alluvial terraces
  elev += ridgePeak(x, z, HILLS_LANDMARKS.lalmai.x, HILLS_LANDMARKS.lalmai.z, 0.32, 0.42, 0.14, -0.15);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.madhupur.x, HILLS_LANDMARKS.madhupur.z, 0.68, 0.85, 0.12, -0.1);
  elev += ridgePeak(x, z, HILLS_LANDMARKS.barind.x, HILLS_LANDMARKS.barind.z, 0.92, 0.96, 0.14, 0.1);

  // Gentle subsidence along central Padma-Meghna confluence
  elev -= ridgePeak(x, z, HILLS_LANDMARKS.delta.x, HILLS_LANDMARKS.delta.z, 1.85, 1.9, 0.025, 0);

  // Fine organic ridge texture weighted exclusively into highland zones
  const hillMask = Math.min(1, Math.max(0, (elev - 0.16) / 0.65));
  if (hillMask > 0.01) {
    const fold =
      Math.sin(x * 6.2 + z * 1.9) * Math.cos(z * 4.4 - x * 2.1) * 0.065 +
      Math.sin(x * 11.4 - z * 3.8) * 0.022;
    elev += fold * hillMask;
  }

  // Smooth taper along the far southern delta shelf
  const southTaper = z > 3.9 ? Math.max(0.45, 1 - (z - 3.9) * 0.18) : 1;
  return Math.max(0.02, Math.min(MAX_ELEV, elev * southTaper));
}

function findBoundaryCrossing(ax, az, aIn, bx, bz) {
  let loX = ax;
  let loZ = az;
  let hiX = bx;
  let hiZ = bz;
  let insideFlag = aIn;
  for (let i = 0; i < 10; i += 1) {
    const mx = (loX + hiX) * 0.5;
    const mz = (loZ + hiZ) * 0.5;
    const mIn = isInsideBangladesh(mx, mz);
    if (mIn === insideFlag) {
      loX = mx;
      loZ = mz;
      insideFlag = mIn;
    } else {
      hiX = mx;
      hiZ = mz;
    }
  }
  const bxOut = (loX + hiX) * 0.5;
  const bzOut = (loZ + hiZ) * 0.5;
  return { x: bxOut, z: bzOut, y: getElevation(bxOut, bzOut) };
}

function pushUpwardTriangle(positions, elevNorms, a, b, c) {
  // Enforce counter-clockwise winding viewed from +Y so surface normals point upward
  const crossY = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
  const p2 = crossY >= 0 ? b : c;
  const p3 = crossY >= 0 ? c : b;

  positions.push(a.x, a.y, a.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
  elevNorms.push(
    Math.min(1, Math.max(0, (a.y - 0.03) / 1.15)),
    Math.min(1, Math.max(0, (p2.y - 0.03) / 1.15)),
    Math.min(1, Math.max(0, (p3.y - 0.03) / 1.15))
  );
}

/**
 * Builds an exact-silhouette 3D top surface from Bangladesh GeoJSON rings by
 * grid-sampling interior triangles and binary-clipping boundary triangles.
 */
function buildBangladeshTopSurfaceGeometry() {
  const minX = -PROJ_W / 2 - 0.12;
  const maxX = PROJ_W / 2 + 0.12;
  const minZ = -PROJ_H / 2 - 0.12;
  const maxZ = PROJ_H / 2 + 0.12;
  const dx = (maxX - minX) / GRID_X;
  const dz = (maxZ - minZ) / GRID_Z;

  const stride = GRID_X + 1;
  const vx = new Float32Array((GRID_X + 1) * (GRID_Z + 1));
  const vy = new Float32Array((GRID_X + 1) * (GRID_Z + 1));
  const vz = new Float32Array((GRID_X + 1) * (GRID_Z + 1));
  const vin = new Uint8Array((GRID_X + 1) * (GRID_Z + 1));

  for (let iz = 0; iz <= GRID_Z; iz += 1) {
    const z = minZ + iz * dz;
    for (let ix = 0; ix <= GRID_X; ix += 1) {
      const x = minX + ix * dx;
      const idx = iz * stride + ix;
      vx[idx] = x;
      vz[idx] = z;
      const inside = isInsideBangladesh(x, z);
      vin[idx] = inside ? 1 : 0;
      vy[idx] = getElevation(x, z);
    }
  }

  const positions = [];
  const elevNorms = [];

  const processTri = (i0, i1, i2) => {
    const in0 = vin[i0] === 1;
    const in1 = vin[i1] === 1;
    const in2 = vin[i2] === 1;
    const count = (in0 ? 1 : 0) + (in1 ? 1 : 0) + (in2 ? 1 : 0);
    if (count === 0) return;

    const p0 = { x: vx[i0], y: vy[i0], z: vz[i0] };
    const p1 = { x: vx[i1], y: vy[i1], z: vz[i1] };
    const p2 = { x: vx[i2], y: vy[i2], z: vz[i2] };

    if (count === 3) {
      pushUpwardTriangle(positions, elevNorms, p0, p1, p2);
      return;
    }

    const verts = [
      { pt: p0, inside: in0 },
      { pt: p1, inside: in1 },
      { pt: p2, inside: in2 },
    ];
    const insideVerts = verts.filter((v) => v.inside).map((v) => v.pt);
    const outsideVerts = verts.filter((v) => !v.inside).map((v) => v.pt);

    if (count === 1) {
      const vIn = insideVerts[0];
      const oA = outsideVerts[0];
      const oB = outsideVerts[1];
      const cA = findBoundaryCrossing(vIn.x, vIn.z, true, oA.x, oA.z);
      const cB = findBoundaryCrossing(vIn.x, vIn.z, true, oB.x, oB.z);
      pushUpwardTriangle(positions, elevNorms, vIn, cA, cB);
    } else {
      const inA = insideVerts[0];
      const inB = insideVerts[1];
      const vOut = outsideVerts[0];
      const cA = findBoundaryCrossing(inA.x, inA.z, true, vOut.x, vOut.z);
      const cB = findBoundaryCrossing(inB.x, inB.z, true, vOut.x, vOut.z);
      pushUpwardTriangle(positions, elevNorms, inA, inB, cB);
      pushUpwardTriangle(positions, elevNorms, inA, cB, cA);
    }
  };

  for (let iz = 0; iz < GRID_Z; iz += 1) {
    for (let ix = 0; ix < GRID_X; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      processTri(a, c, b);
      processTri(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3));
  geometry.computeVertexNormals();
  geometry.userData.elevNorms = elevNorms;
  return geometry;
}

function subdivideRing(pts, maxStep = 0.08) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / maxStep));
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

/**
 * Builds both:
 * 1) Razor-thin polyline division borders lifted over the 3D terrain relief
 * 2) Extruded exterior slab side walls strictly along international borders & coastlines
 */
function buildBordersAndSideWalls() {
  const linePositions = [];
  const wallPositions = [];

  DIVISION_FEATURES.forEach((division) => {
    division.polygons.forEach((poly) => {
      const rings = [poly.outer, ...poly.holes];
      rings.forEach((ring) => {
        const dense = subdivideRing(ring.pts, 0.08);
        if (dense.length < 3) return;

        for (let i = 0; i < dense.length; i += 1) {
          const p0 = dense[i];
          const p1 = dense[(i + 1) % dense.length];
          const y0 = getElevation(p0.x, p0.z);
          const y1 = getElevation(p1.x, p1.z);

          linePositions.push(p0.x, y0 + BORDER_LIFT, p0.z, p1.x, y1 + BORDER_LIFT, p1.z);

          const dx = p1.x - p0.x;
          const dz = p1.z - p0.z;
          const len = Math.hypot(dx, dz);
          if (len < 1e-4) continue;

          // Candidate outward normal (nz = -dx/len, nx = dz/len) matches CCW wall when A -> B
          const nx = dz / len;
          const nz = -dx / len;
          const mx = (p0.x + p1.x) * 0.5;
          const mz = (p0.z + p1.z) * 0.5;

          const plusOutside = !isInsideBangladesh(mx + nx * 0.045, mz + nz * 0.045);
          const minusOutside = !isInsideBangladesh(mx - nx * 0.045, mz - nz * 0.045);

          // Skip internal shared borders between Bangladesh divisions
          if (!plusOutside && !minusOutside) continue;

          // Orient edge A -> B so outward normal faces the exterior air/ocean
          const ax = plusOutside ? p0.x : p1.x;
          const az = plusOutside ? p0.z : p1.z;
          const ay = plusOutside ? y0 : y1;
          const bx = plusOutside ? p1.x : p0.x;
          const bz = plusOutside ? p1.z : p0.z;
          const by = plusOutside ? y1 : y0;

          wallPositions.push(
            ax, ay, az,
            bx, by, bz,
            ax, SLAB_BASE_Y, az,

            bx, by, bz,
            bx, SLAB_BASE_Y, bz,
            ax, SLAB_BASE_Y, az
          );
        }
      });
    });
  });

  const borderGeo = new THREE.BufferGeometry();
  borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPositions, 3));
  wallGeo.computeVertexNormals();

  return { borderGeo, wallGeo };
}

function applyTerrainVertexColors(geometry, palette) {
  const colorAttr = geometry.attributes.color;
  const elevNorms = geometry.userData.elevNorms;
  if (!colorAttr || !elevNorms) return;

  const low = new THREE.Color(palette.lowCol);
  const mid = new THREE.Color(palette.midCol);
  const hill = new THREE.Color(palette.hillCol);
  const peak = new THREE.Color(palette.peakCol);
  const tmp = new THREE.Color();

  for (let i = 0; i < elevNorms.length; i += 1) {
    const t = elevNorms[i];
    if (t < 0.2) {
      tmp.lerpColors(low, mid, t / 0.2);
    } else if (t < 0.58) {
      tmp.lerpColors(mid, hill, (t - 0.2) / 0.38);
    } else {
      tmp.lerpColors(hill, peak, Math.min(1, (t - 0.58) / 0.42));
    }
    colorAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  colorAttr.needsUpdate = true;
}

function createGroundShadowTexture(rgbaColor, isDarkStage = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (isDarkStage) {
      // Soft radial studio light-pool (#15181F -> #090A0C) plus subtle center contact shadow
      const poolGrad = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
      poolGrad.addColorStop(0, 'rgba(36, 43, 56, 0.62)');
      poolGrad.addColorStop(0.45, 'rgba(21, 24, 31, 0.42)');
      poolGrad.addColorStop(1, 'rgba(9, 10, 12, 0)');
      ctx.fillStyle = poolGrad;
      ctx.fillRect(0, 0, 256, 256);

      const contactGrad = ctx.createRadialGradient(128, 128, 16, 128, 128, 86);
      contactGrad.addColorStop(0, 'rgba(4, 5, 8, 0.52)');
      contactGrad.addColorStop(0.65, 'rgba(4, 5, 8, 0.18)');
      contactGrad.addColorStop(1, 'rgba(4, 5, 8, 0)');
      ctx.fillStyle = contactGrad;
      ctx.fillRect(0, 0, 256, 256);
    } else {
      const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
      grad.addColorStop(0, rgbaColor);
      grad.addColorStop(0.55, rgbaColor.replace(/[\d.]+\)$/, '0.16)'));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFlightArcHandle(fromPt, toPt, colorHex, opacity) {
  const startY = getElevation(fromPt.x, fromPt.z) + 0.08;
  const endY = getElevation(toPt.x, toPt.z) + 0.14;
  const p0 = new THREE.Vector3(fromPt.x, startY, fromPt.z);
  const p2 = new THREE.Vector3(toPt.x, endY, toPt.z);
  const dist = p0.distanceTo(p2);

  const mid = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
  mid.y = Math.max(startY, endY) + Math.min(2.6, 0.72 + dist * 0.24);

  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
  const group = new THREE.Group();

  const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.018, 8, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
  });
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);

  const beadGeo = new THREE.SphereGeometry(0.055, 12, 12);
  const beadMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const beadMesh = new THREE.Mesh(beadGeo, beadMat);
  beadMesh.position.copy(p0);

  group.add(tubeMesh, beadMesh);

  return {
    group,
    curves: [curve],
    beadMesh,
    hubPos: p0,
    dispose: () => {
      tubeGeo.dispose();
      tubeMat.dispose();
      beadGeo.dispose();
      beadMat.dispose();
    },
  };
}

function createJourneyArcsHandle(points, colorHex) {
  const group = new THREE.Group();
  const curves = [];
  const disposables = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const startY = getElevation(a.x, a.z) + 0.1;
    const endY = getElevation(b.x, b.z) + 0.1;
    const p0 = new THREE.Vector3(a.x, startY, a.z);
    const p2 = new THREE.Vector3(b.x, endY, b.z);
    const dist = p0.distanceTo(p2);
    if (dist < 0.05) continue;

    const mid = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
    mid.y = Math.max(startY, endY) + Math.min(2.2, 0.55 + dist * 0.22);

    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    curves.push(curve);

    const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.022, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    group.add(tubeMesh);
    disposables.push(tubeGeo, tubeMat);
  }

  const beadGeo = new THREE.SphereGeometry(0.064, 12, 12);
  const beadMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const beadMesh = new THREE.Mesh(beadGeo, beadMat);
  if (curves.length > 0) beadMesh.position.copy(curves[0].getPoint(0));
  group.add(beadMesh);
  disposables.push(beadGeo, beadMat);

  return {
    group,
    curves,
    beadMesh,
    hubPos: curves.length > 0 ? curves[0].getPoint(0) : null,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Unified 3D Topographic Relief Map of Bangladesh (`d3-geo` real GeoJSON boundaries + `three`).
 * Features true country & 8-division silhouettes, sculpted Chattogram Hill Tracts and Sylhet elevation,
 * all 48 projected destination pins, flight & custom journey arcs, damped 3/4 orbit controls,
 * and IntersectionObserver RAF auto-pausing.
 */
export function BangladeshReliefMap3D({
  spots,
  focusSpot,
  activeCategory = null,
  isDark = false,
  journeySpots = [],
  showJourneyRoute = false,
  journeyMetrics = null,
  routeFocusTick = 0,
  paused = false,
  onSelectSpot,
  onOpenSpot,
}) {
  const [hubId, setHubId] = useState('dhaka');
  const [hoveredSpot, setHoveredSpot] = useState(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const wrapRef = useRef(null);
  const containerRef = useRef(null);
  const labelRefs = useRef([]);
  const bayLabelRef = useRef(null);

  const stateRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    terrainGeo: null,
    terrainMat: null,
    wallMat: null,
    borderMat: null,
    shadowPlaneMat: null,
    castShadowMesh: null,
    castShadowMat: null,
    ambientLight: null,
    hemiLight: null,
    keyLight: null,
    rimLight: null,
    backRimLight: null,
    focusRing: null,
    focusRingMat: null,
    hubMarker: null,
    hubMarkerMat: null,
    pins: new Map(),
    hitMeshes: [],
    arcHandle: null,
    inView: true,
    paused,
    contextLost: false,
    isDark,
    activeCategory,
    focusId: focusSpot?.id ?? null,
    showJourneyRoute,
    dragging: false,
    dragDist: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    hoveredId: null,
    reduceMotion: false,
    camCurrent: { ...DEFAULT_CAMERA },
    camTarget: { ...DEFAULT_CAMERA },
    hasPlayedEntrance: false,
    autoRotate: true,
    autoRotateSpeed: 0.35,
    userInteracted: false,
    isFlying: false,
    flyTween: null,
    flyToCamera: null,
    cancelFly: null,
    stopAutoRotate: null,
  });

  const hasInitializedFlyRef = useRef(false);
  const prevCategoryRef = useRef(activeCategory);
  const prevFocusIdRef = useRef(focusSpot?.id ?? null);
  const prevRouteFocusTickRef = useRef(0);

  const callbacksRef = useRef({ onSelectSpot, onOpenSpot });
  useEffect(() => {
    callbacksRef.current = { onSelectSpot, onOpenSpot };
  }, [onSelectSpot, onOpenSpot]);

  const activeHub = HUBS[hubId] ?? HUBS.dhaka;
  const flightKm = useMemo(() => {
    if (!focusSpot?.coordinates) return 0;
    return haversineKm(activeHub, focusSpot.coordinates);
  }, [activeHub, focusSpot]);

  const journeyIdSet = useMemo(() => new Set(journeySpots.map((s) => s.id)), [journeySpots]);

  // Precomputed GeoJSON SVG fallback if WebGL is unavailable in headless/software environments
  const fallbackSvgDivisions = useMemo(() => {
    const svgProj = geoMercator().fitExtent(
      [
        [44, 44],
        [556, 656],
      ],
      bangladeshDivisions
    );
    const svgGen = geoPath(svgProj);
    return bangladeshDivisions.features.map((f) => ({
      name: f.properties.name,
      d: svgGen(f),
    }));
  }, []);

  // Mount & manage WebGL Relief Scene, 48 Pins, Orbit Controls, Raycasting, and IntersectionObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const st = stateRef.current;
    st.reduceMotion = window.matchMedia(MEDIA.reduceMotion).matches;
    if (st.reduceMotion) {
      st.camCurrent = { ...DEFAULT_CAMERA };
      st.camTarget = { ...DEFAULT_CAMERA };
      st.hasPlayedEntrance = true;
      st.autoRotate = false;
    } else {
      st.camCurrent = { ...ENTRANCE_START_CAMERA };
      st.camTarget = { ...ENTRANCE_START_CAMERA };
      st.hasPlayedEntrance = false;
      st.autoRotate = true;
    }
    st.userInteracted = false;
    if (wrapRef.current) {
      wrapRef.current.dataset.reliefEntered = st.hasPlayedEntrance ? 'true' : 'false';
      wrapRef.current.dataset.reliefAutorotate = st.autoRotate ? 'true' : 'false';
    }
    const initPalette = st.isDark ? PALETTES.dark : PALETTES.light;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return undefined;
    }

    const rect0 = container.getBoundingClientRect();
    const width0 = Math.max(1, rect0.width || 640);
    const height0 = Math.max(1, rect0.height || 580);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(width0, height0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const domCanvas = renderer.domElement;
    domCanvas.setAttribute('data-relief-map-canvas', 'true');
    domCanvas.className = 'block h-full w-full touch-none select-none cursor-grab active:cursor-grabbing';
    container.appendChild(domCanvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initPalette.backdrop);

    const camera = new THREE.PerspectiveCamera(36, width0 / height0, 0.1, 80);

    // Architectural studio lighting so CHT and Sylhet hills cast gentle directional shadows
    const ambientLight = new THREE.AmbientLight(initPalette.ambientColor, initPalette.ambientIntensity);
    const hemiLight = new THREE.HemisphereLight(
      initPalette.hemiSky,
      initPalette.hemiGround,
      initPalette.hemiIntensity
    );
    const keyLight = new THREE.DirectionalLight(initPalette.keyColor, initPalette.keyIntensity);
    keyLight.position.set(-8.5, 11.5, 6.5);
    keyLight.castShadow = true;
    const shadowRes = 1024;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 8.5;
    keyLight.shadow.camera.bottom = -8.5;
    keyLight.shadow.bias = -0.0006;

    const rimLight = new THREE.DirectionalLight(initPalette.rimColor, initPalette.rimIntensity);
    rimLight.position.set(8, 5, -7);
    const backRimLight = new THREE.DirectionalLight(initPalette.backRimColor, initPalette.backRimIntensity);
    backRimLight.position.set(-7.5, 5.2, -7.8);
    scene.add(ambientLight, hemiLight, keyLight, rimLight, backRimLight);

    // 1. Exact GeoJSON Sculpted Top Relief Surface
    const terrainGeo = buildBangladeshTopSurfaceGeometry();
    applyTerrainVertexColors(terrainGeo, initPalette);
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: initPalette.roughness,
      metalness: initPalette.metalness,
      flatShading: false,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // 2. Extruded Exterior Slab Side Walls & Subtle Hairline Division Borders
    const { borderGeo, wallGeo } = buildBordersAndSideWalls();
    const wallMat = new THREE.MeshStandardMaterial({
      color: initPalette.sideColor,
      roughness: initPalette.wallRoughness,
      metalness: initPalette.wallMetalness,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;

    const borderMat = new THREE.LineBasicMaterial({
      color: initPalette.borderHex,
      transparent: true,
      opacity: initPalette.borderOpacity,
    });
    const borderLines = new THREE.LineSegments(borderGeo, borderMat);
    scene.add(wallMesh, borderLines);

    // 3. Soft radial shadow plinth / studio floor glow beneath slab
    const shadowTex = createGroundShadowTexture(initPalette.shadowRgba, initPalette.isDarkStage);
    const shadowPlaneGeo = new THREE.PlaneGeometry(14.5, 16.5);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = SLAB_BASE_Y - 0.015;
    scene.add(shadowPlane);

    // Real directional shadow-catcher plane beneath the slab (enabled strictly in Dark Mode)
    const castShadowGeo = new THREE.PlaneGeometry(16, 18);
    castShadowGeo.rotateX(-Math.PI / 2);
    const castShadowMat = new THREE.ShadowMaterial({
      opacity: initPalette.castShadowOpacity,
    });
    const castShadowMesh = new THREE.Mesh(castShadowGeo, castShadowMat);
    castShadowMesh.receiveShadow = true;
    castShadowMesh.position.y = SLAB_BASE_Y - 0.008;
    castShadowMesh.visible = initPalette.castShadowOpacity > 0;
    scene.add(castShadowMesh);

    // 4. Focused Pin Ground Ring + Hub Anchor Ring
    const focusRingGeo = new THREE.RingGeometry(0.115, 0.155, 28);
    focusRingGeo.rotateX(-Math.PI / 2);
    const focusRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const focusRing = new THREE.Mesh(focusRingGeo, focusRingMat);

    const hubMarkerGeo = new THREE.RingGeometry(0.085, 0.135, 24);
    hubMarkerGeo.rotateX(-Math.PI / 2);
    const hubMarkerMat = new THREE.MeshBasicMaterial({
      color: initPalette.hubColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const hubMarker = new THREE.Mesh(hubMarkerGeo, hubMarkerMat);
    scene.add(focusRing, hubMarker);

    // 5. All 48 Architectural Pins (subtle base disc + hairline stem + matte spherical head)
    const pinGroup = new THREE.Group();
    const pinsMap = new Map();
    const hitMeshes = [];

    // [Graphic #2] Sleek ultra-thin vertical architectural stems topped with sharp geometric dots
    const stemGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 8);
    stemGeo.translate(0, 0.5, 0);
    const headGeo = new THREE.SphereGeometry(0.044, 16, 16);
    const headStrokeGeo = new THREE.SphereGeometry(0.054, 12, 12);
    const discGeo = new THREE.CircleGeometry(0.046, 16);
    discGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    spots.forEach((spot) => {
      const { x, z } = projectLngLat(spot.coordinates.lng, spot.coordinates.lat);
      const y = getElevation(x, z);
      const colorHex = initPalette.pins[spot.category] ?? 0x4c8c64;

      const anchor = new THREE.Group();
      anchor.position.set(x, y, z);

      const discMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.35,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = 0.008;

      const stemMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
      });
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.scale.y = 0.24;

      const headMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.28,
        metalness: 0.12,
        transparent: true,
        opacity: 0.96,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 0.255;
      head.castShadow = true;

      const strokeMat = new THREE.MeshBasicMaterial({
        color: initPalette.pinStroke,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.85,
      });
      const stroke = new THREE.Mesh(headStrokeGeo, strokeMat);
      head.add(stroke);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.y = 0.22;
      hit.userData = { spot };

      anchor.add(disc, stem, head, hit);
      pinGroup.add(anchor);
      hitMeshes.push(hit);

      pinsMap.set(spot.id, {
        spot,
        anchor,
        disc,
        discMat,
        stem,
        stemMat,
        head,
        headMat,
        strokeMat,
        worldPos: new THREE.Vector3(x, y, z),
      });
    });

    scene.add(pinGroup);

    st.scene = scene;
    st.camera = camera;
    st.renderer = renderer;
    st.terrainGeo = terrainGeo;
    st.terrainMat = terrainMat;
    st.wallMat = wallMat;
    st.borderMat = borderMat;
    st.shadowPlaneMat = shadowPlaneMat;
    st.castShadowMesh = castShadowMesh;
    st.castShadowMat = castShadowMat;
    st.ambientLight = ambientLight;
    st.hemiLight = hemiLight;
    st.keyLight = keyLight;
    st.rimLight = rimLight;
    st.backRimLight = backRimLight;
    st.focusRing = focusRing;
    st.focusRingMat = focusRingMat;
    st.hubMarker = hubMarker;
    st.hubMarkerMat = hubMarkerMat;
    st.pins = pinsMap;
    st.hitMeshes = hitMeshes;

    const divisionAnchors = DIVISION_FEATURES.map((d) => ({
      name: d.name,
      vec: new THREE.Vector3(d.centroid.x, getElevation(d.centroid.x, d.centroid.z) + 0.14, d.centroid.z),
    }));
    const bayVec = new THREE.Vector3(BAY_ANCHOR.x, -0.1, BAY_ANCHOR.z);
    const tmpProj = new THREE.Vector3();

    const syncDivisionLabels = (w, h) => {
      for (let i = 0; i < divisionAnchors.length; i += 1) {
        const el = labelRefs.current[i];
        if (!el) continue;
        tmpProj.copy(divisionAnchors[i].vec).project(camera);
        if (tmpProj.z > 1 || tmpProj.z < -1) {
          el.style.opacity = '0';
          continue;
        }
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        const inBounds = sx > 24 && sx < w - 24 && sy > 24 && sy < h - 24;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = inBounds ? '1' : '0';
      }

      if (bayLabelRef.current) {
        tmpProj.copy(bayVec).project(camera);
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        const inBounds = tmpProj.z <= 1 && sx > 40 && sx < w - 40 && sy > 30 && sy < h - 30;
        bayLabelRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        bayLabelRef.current.style.opacity = inBounds ? '1' : '0';
      }
    };

    // Raycasting & Damped Pointer Orbit (wheel stays unlocked for page scroll)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let canvasRect = domCanvas.getBoundingClientRect();
    let pointerInside = false;
    let raycastRafId = 0;
    let lastHoverX = 0;
    let lastHoverY = 0;

    const refreshCanvasRect = () => {
      canvasRect = domCanvas.getBoundingClientRect();
    };

    const pickSpotAtClient = (clientX, clientY) => {
      const rect = canvasRect;
      if (!rect || rect.width === 0 || rect.height === 0) return null;
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      pointerNdc.x = (sx / rect.width) * 2 - 1;
      pointerNdc.y = -(sy / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(st.hitMeshes, false);
      if (hits.length === 0) return null;

      for (let i = 0; i < hits.length; i += 1) {
        const hitSpot = hits[i].object.userData?.spot;
        if (!hitSpot) continue;
        if (st.activeCategory && !st.showJourneyRoute && hitSpot.category !== st.activeCategory) continue;
        return { spot: hitSpot, x: sx, y: sy };
      }
      return null;
    };

    const runHoverRaycast = () => {
      raycastRafId = 0;
      if (!pointerInside || st.dragging || !st.inView) return;
      const picked = pickSpotAtClient(lastHoverX, lastHoverY);
      if (picked) {
        domCanvas.style.cursor = 'pointer';
        st.hoveredId = picked.spot.id;
        setHoveredSpot({ spot: picked.spot, x: picked.x, y: picked.y });
      } else {
        domCanvas.style.cursor = 'grab';
        if (st.hoveredId !== null) {
          st.hoveredId = null;
          setHoveredSpot(null);
        }
      }
    };

    const onPointerEnter = () => {
      pointerInside = true;
      refreshCanvasRect();
    };

    const onPointerDown = (e) => {
      st.stopAutoRotate?.();
      st.cancelFly?.();
      pointerInside = true;
      refreshCanvasRect();
      st.dragging = true;
      st.dragDist = 0;
      st.lastPointerX = e.clientX;
      st.lastPointerY = e.clientY;
      try {
        domCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointer events
      }
    };

    const onPointerMove = (e) => {
      if (st.dragging) {
        const dx = e.clientX - st.lastPointerX;
        const dy = e.clientY - st.lastPointerY;
        st.lastPointerX = e.clientX;
        st.lastPointerY = e.clientY;
        st.dragDist += Math.hypot(dx, dy);

        st.camTarget.theta -= dx * 0.0052;
        st.camTarget.phi = Math.max(0.38, Math.min(1.28, st.camTarget.phi - dy * 0.0044));
        if (st.dragDist > 5 && st.hoveredId !== null) {
          st.hoveredId = null;
          setHoveredSpot(null);
        }
        return;
      }

      if (e.pointerType === 'touch' || !pointerInside || !st.inView) return;
      lastHoverX = e.clientX;
      lastHoverY = e.clientY;
      if (!raycastRafId) {
        raycastRafId = window.requestAnimationFrame(runHoverRaycast);
      }
    };

    const onPointerUp = (e) => {
      const wasClick = st.dragging && st.dragDist < 6;
      st.dragging = false;
      try {
        if (domCanvas.hasPointerCapture(e.pointerId)) {
          domCanvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      if (wasClick) {
        refreshCanvasRect();
        const picked = pickSpotAtClient(e.clientX, e.clientY);
        if (picked) {
          const isSame = st.focusId === picked.spot.id;
          callbacksRef.current.onSelectSpot?.(picked.spot.id);
          if (isSame) {
            callbacksRef.current.onOpenSpot?.(picked.spot.id);
          }
        }
      }
    };

    const onPointerLeave = () => {
      pointerInside = false;
      if (raycastRafId) {
        window.cancelAnimationFrame(raycastRafId);
        raycastRafId = 0;
      }
      st.dragging = false;
      st.hoveredId = null;
      setHoveredSpot(null);
    };

    domCanvas.addEventListener('pointerenter', onPointerEnter, { passive: true });
    domCanvas.addEventListener('pointerdown', onPointerDown);
    domCanvas.addEventListener('pointermove', onPointerMove, { passive: true });
    domCanvas.addEventListener('pointerup', onPointerUp);
    domCanvas.addEventListener('pointerleave', onPointerLeave);

    let sizeW = width0;
    let sizeH = height0;
    let resizeShadowTimer = 0;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r || r.width < 1 || r.height < 1) return;
      sizeW = r.width;
      sizeH = r.height;
      camera.aspect = sizeW / sizeH;
      camera.updateProjectionMatrix();
      renderer.setSize(sizeW, sizeH);
      refreshCanvasRect();
      syncDivisionLabels(sizeW, sizeH);
      if (!st.contextLost) {
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        wakeLoop();
      }
      if (resizeShadowTimer) window.clearTimeout(resizeShadowTimer);
      resizeShadowTimer = window.setTimeout(() => {
        if (!st.contextLost && st.renderer) {
          st.renderer.shadowMap.needsUpdate = true;
          st.renderer.render(scene, camera);
        }
      }, 150);
    });
    ro.observe(container);

    const onViewportResize = () => {
      refreshCanvasRect();
      syncDivisionLabels(sizeW, sizeH);
      if (!st.contextLost && st.renderer) {
        st.renderer.shadowMap.needsUpdate = true;
        st.renderer.render(scene, camera);
        wakeLoop();
      }
    };
    window.addEventListener('db:viewport-resize', onViewportResize);

    let rafId = 0;
    let prevTs = performance.now();
    let elapsed = 0;

    const renderFrame = (now) => {
      rafId = 0;
      if (!st.inView || st.paused || st.contextLost || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      if (!st.reduceMotion) elapsed += dt;

      if (!st.isFlying) {
        if (st.autoRotate && st.hasPlayedEntrance && !st.dragging && !st.reduceMotion) {
          st.camTarget.theta += dt * ((Math.PI * 2) / 60) * st.autoRotateSpeed;
        }
        const damp = 1 - Math.exp(-dt * 8.2);
        st.camCurrent.theta += (st.camTarget.theta - st.camCurrent.theta) * damp;
        st.camCurrent.phi += (st.camTarget.phi - st.camCurrent.phi) * damp;
        st.camCurrent.radius += (st.camTarget.radius - st.camCurrent.radius) * damp;
        st.camCurrent.lookX += (st.camTarget.lookX - st.camCurrent.lookX) * damp;
        st.camCurrent.lookY += (st.camTarget.lookY - st.camCurrent.lookY) * damp;
        st.camCurrent.lookZ += (st.camTarget.lookZ - st.camCurrent.lookZ) * damp;
      }

      const { theta, phi, radius, lookX, lookY, lookZ } = st.camCurrent;
      camera.position.set(
        lookX + radius * Math.sin(phi) * Math.sin(theta),
        lookY + radius * Math.cos(phi),
        lookZ + radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(lookX, lookY, lookZ);

      syncDivisionLabels(sizeW, sizeH);

      // Subtle traveling plane/route pulse
      if (st.arcHandle?.curves?.length && st.arcHandle?.beadMesh && !st.reduceMotion) {
        const curves = st.arcHandle.curves;
        const speed = curves.length > 1 ? 0.28 : 0.42;
        const total = (elapsed * speed) % curves.length;
        const idx = Math.floor(total);
        const localT = total - idx;
        const pt = curves[idx].getPoint(localT);
        st.arcHandle.beadMesh.position.copy(pt);
      }

      if (st.focusRing) {
        const pulse = st.reduceMotion ? 1 : 1 + Math.sin(elapsed * 2.4) * 0.14;
        st.focusRing.scale.setScalar(pulse);
      }

      renderer.render(scene, camera);

      if (st.inView && !st.paused && !st.contextLost && !document.hidden) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const wakeLoop = () => {
      if (!rafId && st.inView && !st.paused && !st.contextLost && !document.hidden) {
        prevTs = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onContextLost = (event) => {
      event.preventDefault();
      st.contextLost = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (raycastRafId) {
        window.cancelAnimationFrame(raycastRafId);
        raycastRafId = 0;
      }
      setContextLost(true);
    };

    const onContextRestored = () => {
      st.contextLost = false;
      setContextLost(false);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      syncDivisionLabels(sizeW, sizeH);
      wakeLoop();
    };

    domCanvas.addEventListener('webglcontextlost', onContextLost, false);
    domCanvas.addEventListener('webglcontextrestored', onContextRestored, false);

    // Perform an immediate initial paint & position labels synchronously
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    syncDivisionLabels(sizeW, sizeH);

    const io = new IntersectionObserver(
      (entries) => {
        st.inView = Boolean(entries[0]?.isIntersecting);
        if (st.inView) {
          refreshCanvasRect();
          wakeLoop();
        } else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '200px', threshold: 0.01 }
    );
    io.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (st.inView) {
        wakeLoop();
      }
    };
    const stopAutoRotate = () => {
      st.autoRotate = false;
      st.userInteracted = true;
      if (wrapRef.current) {
        wrapRef.current.dataset.reliefAutorotate = 'false';
      }
    };

    const cancelFly = () => {
      if (st.flyTween) {
        st.flyTween.kill();
        st.flyTween = null;
      }
      st.isFlying = false;
      Object.assign(st.camTarget, st.camCurrent);
    };

    const flyToCamera = (pose, opts = {}) => {
      const duration = opts.duration ?? 1.15;
      const ease = opts.ease ?? 'power3.inOut';
      if (st.flyTween) {
        st.flyTween.kill();
        st.flyTween = null;
      }
      if (st.reduceMotion) {
        st.isFlying = false;
        Object.assign(st.camCurrent, pose);
        Object.assign(st.camTarget, pose);
        wakeLoop();
        return;
      }
      st.isFlying = true;
      wakeLoop();
      st.flyTween = gsap.to(st.camCurrent, {
        theta: pose.theta,
        phi: pose.phi,
        radius: pose.radius,
        lookX: pose.lookX,
        lookY: pose.lookY,
        lookZ: pose.lookZ,
        duration,
        ease,
        overwrite: 'auto',
        onUpdate: () => {
          Object.assign(st.camTarget, st.camCurrent);
          wakeLoop();
        },
        onComplete: () => {
          st.isFlying = false;
          st.flyTween = null;
          Object.assign(st.camTarget, st.camCurrent);
          wakeLoop();
        },
      });
    };

    const entranceIo = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || st.hasPlayedEntrance) return;
        st.hasPlayedEntrance = true;
        if (wrapRef.current) {
          wrapRef.current.dataset.reliefEntered = 'true';
        }
        entranceIo.disconnect();
        if (!st.userInteracted && !st.reduceMotion) {
          flyToCamera(DEFAULT_CAMERA, { duration: 1.25, ease: 'power3.out' });
        }
      },
      { threshold: 0.2 }
    );
    if (!st.hasPlayedEntrance) {
      entranceIo.observe(container);
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    st.wakeLoop = wakeLoop;
    st.stopLoop = stopLoop;
    st.cancelFly = cancelFly;
    st.flyToCamera = flyToCamera;
    st.stopAutoRotate = stopAutoRotate;
    wakeLoop();

    return () => {
      cancelFly();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (raycastRafId) window.cancelAnimationFrame(raycastRafId);
      if (resizeShadowTimer) window.clearTimeout(resizeShadowTimer);
      io.disconnect();
      entranceIo.disconnect();
      ro.disconnect();
      window.removeEventListener('db:viewport-resize', onViewportResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      domCanvas.removeEventListener('pointerenter', onPointerEnter);
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      domCanvas.removeEventListener('pointermove', onPointerMove);
      domCanvas.removeEventListener('pointerup', onPointerUp);
      domCanvas.removeEventListener('pointerleave', onPointerLeave);
      domCanvas.removeEventListener('webglcontextlost', onContextLost, false);
      domCanvas.removeEventListener('webglcontextrestored', onContextRestored, false);

      if (st.arcHandle) {
        scene.remove(st.arcHandle.group);
        st.arcHandle.dispose();
        st.arcHandle = null;
      }

      terrainGeo.dispose();
      terrainMat.dispose();
      wallGeo.dispose();
      wallMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      st.shadowPlaneMat?.map?.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      castShadowGeo.dispose();
      castShadowMat.dispose();
      focusRingGeo.dispose();
      focusRingMat.dispose();
      hubMarkerGeo.dispose();
      hubMarkerMat.dispose();
      stemGeo.dispose();
      headGeo.dispose();
      headStrokeGeo.dispose();
      discGeo.dispose();
      hitGeo.dispose();
      hitMat.dispose();
      pinsMap.forEach((p) => {
        p.discMat.dispose();
        p.stemMat.dispose();
        p.headMat.dispose();
        p.strokeMat.dispose();
      });

      renderer.dispose();
      domCanvas.remove();
      st.scene = null;
      st.camera = null;
      st.renderer = null;
      st.wakeLoop = null;
      st.stopLoop = null;
      st.cancelFly = null;
      st.flyToCamera = null;
      st.stopAutoRotate = null;
      st.pins = new Map();
      st.hitMeshes = [];
    };
  }, [spots]);

  // Pause 3D WebGL RAF loop while fullscreen modals/lightbox cover the viewport
  useEffect(() => {
    const st = stateRef.current;
    st.paused = paused;
    if (paused) {
      st.stopLoop?.();
    } else {
      st.wakeLoop?.();
    }
  }, [paused]);

  // Reactively re-theme terrain vertex colors, materials, pins, and studio lighting when Light/Dark switches
  useEffect(() => {
    const st = stateRef.current;
    st.isDark = isDark;
    const palette = isDark ? PALETTES.dark : PALETTES.light;

    if (st.scene) st.scene.background = new THREE.Color(palette.backdrop);
    if (st.terrainGeo) applyTerrainVertexColors(st.terrainGeo, palette);
    if (st.terrainMat) {
      st.terrainMat.roughness = palette.roughness;
      st.terrainMat.metalness = palette.metalness;
      st.terrainMat.needsUpdate = true;
    }
    if (st.wallMat) {
      st.wallMat.color.setHex(palette.sideColor);
      st.wallMat.roughness = palette.wallRoughness;
      st.wallMat.metalness = palette.wallMetalness;
      st.wallMat.needsUpdate = true;
    }
    if (st.borderMat) {
      st.borderMat.color.setHex(palette.borderHex);
      st.borderMat.opacity = palette.borderOpacity;
    }
    if (st.ambientLight) {
      st.ambientLight.color.setHex(palette.ambientColor);
      st.ambientLight.intensity = palette.ambientIntensity;
    }
    if (st.hemiLight) {
      st.hemiLight.color.setHex(palette.hemiSky);
      st.hemiLight.groundColor.setHex(palette.hemiGround);
      st.hemiLight.intensity = palette.hemiIntensity;
    }
    if (st.keyLight) {
      st.keyLight.color.setHex(palette.keyColor);
      st.keyLight.intensity = palette.keyIntensity;
    }
    if (st.rimLight) {
      st.rimLight.color.setHex(palette.rimColor);
      st.rimLight.intensity = palette.rimIntensity;
    }
    if (st.backRimLight) {
      st.backRimLight.color.setHex(palette.backRimColor);
      st.backRimLight.intensity = palette.backRimIntensity;
    }
    if (st.castShadowMat && st.castShadowMesh) {
      st.castShadowMat.opacity = palette.castShadowOpacity;
      st.castShadowMesh.visible = palette.castShadowOpacity > 0;
    }
    if (st.hubMarkerMat) st.hubMarkerMat.color.setHex(palette.hubColor);

    if (st.shadowPlaneMat) {
      const oldTex = st.shadowPlaneMat.map;
      st.shadowPlaneMat.map = createGroundShadowTexture(palette.shadowRgba, palette.isDarkStage);
      st.shadowPlaneMat.needsUpdate = true;
      oldTex?.dispose();
    }

    st.pins.forEach((p) => {
      const hex = palette.pins[p.spot.category] ?? 0x10b981;
      p.discMat.color.setHex(hex);
      p.stemMat.color.setHex(hex);
      p.headMat.color.setHex(hex);
      p.strokeMat.color.setHex(palette.pinStroke);
    });

    if (st.renderer) {
      st.renderer.shadowMap.needsUpdate = true;
      if (st.scene && st.camera) st.renderer.render(st.scene, st.camera);
    }
    st.wakeLoop?.();
  }, [isDark]);

  // Update active focus pin, category filtering, flight arc & multi-stop journey arcs
  useEffect(() => {
    const st = stateRef.current;
    st.focusId = focusSpot?.id ?? null;
    st.activeCategory = activeCategory;
    st.showJourneyRoute = showJourneyRoute;

    const palette = isDark ? PALETTES.dark : PALETTES.light;
    const focusPinHex = palette.pins[focusSpot?.category] ?? 0x10b981;

    st.pins.forEach((p, id) => {
      const isFocus = id === focusSpot?.id;
      const inJourney = showJourneyRoute && journeyIdSet.has(id);
      const dimmed = Boolean(activeCategory) && !showJourneyRoute && p.spot.category !== activeCategory;

      const stemH = isFocus ? 0.36 : inJourney ? 0.28 : dimmed ? 0.1 : 0.24;
      p.stem.scale.y = stemH;
      p.head.position.y = stemH + 0.015;
      p.head.scale.setScalar(isFocus ? 1.4 : inJourney ? 1.18 : dimmed ? 0.6 : 1);

      p.discMat.opacity = isFocus ? 0.6 : dimmed ? 0.06 : 0.3;
      p.stemMat.opacity = isFocus ? 0.95 : dimmed ? 0.08 : 0.65;
      p.headMat.opacity = isFocus ? 1 : dimmed ? 0.14 : 0.92;
      p.strokeMat.opacity = dimmed ? 0.1 : 0.85;
    });

    const focusedPin = focusSpot ? st.pins.get(focusSpot.id) : null;
    if (focusedPin && st.focusRing && st.focusRingMat) {
      st.focusRing.position.set(focusedPin.worldPos.x, focusedPin.worldPos.y + 0.015, focusedPin.worldPos.z);
      st.focusRingMat.color.setHex(focusPinHex);
    }

    // [Upgrade #1] Cinematic GSAP Camera Fly-To on category filter, pin/spot selection, or journey route jump
    const categoryChanged = prevCategoryRef.current !== activeCategory;
    const focusChanged = prevFocusIdRef.current !== (focusSpot?.id ?? null);
    const routeTickChanged = routeFocusTick !== prevRouteFocusTickRef.current;
    if (!hasInitializedFlyRef.current) {
      hasInitializedFlyRef.current = true;
      prevCategoryRef.current = activeCategory;
      prevFocusIdRef.current = focusSpot?.id ?? null;
      prevRouteFocusTickRef.current = routeFocusTick;
    } else {
      if (routeTickChanged && focusedPin) {
        st.stopAutoRotate?.();
        const { x, y, z } = focusedPin.worldPos;
        st.flyToCamera?.({
          theta: Math.max(-0.85, Math.min(0.65, -x * 0.14 - 0.18)),
          phi: 0.78,
          radius: 9.2,
          lookX: x * 0.72,
          lookY: y * 0.65 + 0.14,
          lookZ: z * 0.72,
        });
      } else if (categoryChanged) {
        st.stopAutoRotate?.();
        const targetPose = activeCategory
          ? (CATEGORY_CAMERA_PRESETS[activeCategory] ?? DEFAULT_CAMERA)
          : DEFAULT_CAMERA;
        st.flyToCamera?.(targetPose);
      } else if (focusChanged && focusedPin) {
        st.stopAutoRotate?.();
        const { x, y, z } = focusedPin.worldPos;
        st.flyToCamera?.({
          theta: Math.max(-0.85, Math.min(0.65, -x * 0.14 - 0.18)),
          phi: 0.78,
          radius: 9.2,
          lookX: x * 0.72,
          lookY: y * 0.65 + 0.14,
          lookZ: z * 0.72,
        });
      }
      prevCategoryRef.current = activeCategory;
      prevFocusIdRef.current = focusSpot?.id ?? null;
      prevRouteFocusTickRef.current = routeFocusTick;
    }

    if (st.scene) {
      if (st.arcHandle) {
        st.scene.remove(st.arcHandle.group);
        st.arcHandle.dispose();
        st.arcHandle = null;
      }

      if (showJourneyRoute && journeySpots.length >= 2) {
        const pts = journeySpots.map((s) => projectLngLat(s.coordinates.lng, s.coordinates.lat));
        const nextArc = createJourneyArcsHandle(pts, palette.journeyArcColor);
        st.scene.add(nextArc.group);
        st.arcHandle = nextArc;
        if (st.hubMarker && nextArc.hubPos) {
          st.hubMarker.position.set(nextArc.hubPos.x, nextArc.hubPos.y - 0.07, nextArc.hubPos.z);
        }
      } else if (focusSpot) {
        const hubPt = projectLngLat(activeHub.lng, activeHub.lat);
        const targetPt = projectLngLat(focusSpot.coordinates.lng, focusSpot.coordinates.lat);
        const nextArc = createFlightArcHandle(hubPt, targetPt, palette.arcColor, palette.arcOpacity);
        st.scene.add(nextArc.group);
        st.arcHandle = nextArc;
        if (st.hubMarker) {
          st.hubMarker.position.set(nextArc.hubPos.x, nextArc.hubPos.y - 0.06, nextArc.hubPos.z);
        }
      }
    }

    if (st.renderer) st.renderer.shadowMap.needsUpdate = true;
    st.wakeLoop?.();
  }, [focusSpot, activeCategory, activeHub, isDark, showJourneyRoute, journeySpots, journeyIdSet, routeFocusTick]);

  const adjustZoom = (delta) => {
    stateRef.current.stopAutoRotate?.();
    stateRef.current.cancelFly?.();
    stateRef.current.camTarget.radius = Math.max(7.5, Math.min(19.5, stateRef.current.camTarget.radius + delta));
    stateRef.current.wakeLoop?.();
  };

  const resetOrbit = () => {
    stateRef.current.stopAutoRotate?.();
    if (stateRef.current.flyToCamera) {
      stateRef.current.flyToCamera(DEFAULT_CAMERA);
    } else {
      Object.assign(stateRef.current.camTarget, DEFAULT_CAMERA);
      stateRef.current.wakeLoop?.();
    }
  };

  const activePinHex = (isDark ? PALETTES.dark : PALETTES.light).pinHex;

  if (webglFailed) {
    return (
      <div
        data-relief-fallback
        className="relative flex h-full min-h-[460px] flex-col items-center justify-center rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#EFE7D9] p-5 text-[#1E1915] dark:border-white/10 dark:bg-[#090A0C] dark:text-[#F2EFE9]"
      >
        <svg viewBox="0 0 600 700" className="max-h-[460px] w-full" aria-label="Outline map of Bangladesh">
          {fallbackSvgDivisions.map((d) => (
            <path
              key={d.name}
              d={d.d}
              className="fill-[#EAE0D0] stroke-[#241E18]/25 dark:fill-[#171A20] dark:stroke-white/20"
              strokeWidth={1.2}
            />
          ))}
        </svg>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[#61564A] dark:text-[#9C978E]">
          <Mountain className="h-3.5 w-3.5" strokeWidth={1.25} />
          Hardware WebGL disabled — showing GeoJSON silhouette
        </p>
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      data-relief-map-wrap
      data-relief-theme={isDark ? 'dark' : 'light'}
      data-relief-entered="false"
      data-relief-autorotate="true"
      className="relative h-full w-full overflow-hidden rounded-xl bg-[#EFE7D9] text-[#1E1915] transition-colors duration-300 dark:bg-[#090A0C] dark:text-[#F2EFE9]"
    >
      {/* Top HUD Bar: Dhaka / Chattogram Hub Switcher & Zoom Controls */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
        <div
          role="group"
          aria-label="Select flight arc origin hub"
          data-relief-hub-toggle
          className="pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC]/95 p-1 transition-colors duration-300 dark:border-white/10 dark:bg-[#111317]/95"
        >
          {Object.values(HUBS).map((hub) => {
            const on = hubId === hub.id;
            return (
              <button
                key={hub.id}
                type="button"
                data-relief-hub={hub.id}
                data-cursor="magnetic"
                aria-pressed={on}
                onClick={() => setHubId(hub.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors duration-150 active:scale-95 ${
                  on
                    ? 'bg-[#1E1915] text-[#FAF5EC] dark:bg-[#F2EFE9] dark:text-[#090A0C]'
                    : 'text-[#61564A] hover:text-[#1E1915] dark:text-[#9C978E] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <Navigation className="h-3 w-3" strokeWidth={1.25} />
                <span>{hub.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="3D Relief map zoom and reset controls"
          className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC]/95 p-1 transition-colors duration-300 dark:border-white/10 dark:bg-[#111317]/95"
        >
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => adjustZoom(-2)}
            aria-label="Zoom 3D relief map in"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#1E1915] transition-colors hover:bg-[#EAE0D0] active:scale-95 dark:text-[#F2EFE9] dark:hover:bg-white/10 sm:h-8 sm:w-8"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.25} />
          </button>
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => adjustZoom(2)}
            aria-label="Zoom 3D relief map out"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#1E1915] transition-colors hover:bg-[#EAE0D0] active:scale-95 dark:text-[#F2EFE9] dark:hover:bg-white/10 sm:h-8 sm:w-8"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={1.25} />
          </button>
          <button
            type="button"
            data-relief-reset-view
            data-cursor="magnetic"
            onClick={resetOrbit}
            aria-label="Reset 3D relief map perspective"
            className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[10px] font-medium whitespace-nowrap text-[#1E1915] transition-colors hover:bg-[#EAE0D0] active:scale-95 dark:text-[#F2EFE9] dark:hover:bg-white/10 sm:h-8 sm:px-2.5 sm:text-[11px]"
          >
            <RotateCcw className="h-3 w-3 shrink-0" strokeWidth={1.25} />
            <span className="hidden sm:inline">Reset View</span>
          </button>
        </div>
      </div>

      {/* Three.js Canvas Mount */}
      <div ref={containerRef} data-cursor="ORBIT 3D" className="relative z-10 h-full w-full" />

      {/* Projected 8 Division & Bay of Bengal Micro-Labels (positioned directly in RAF for zero React re-renders) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
        {DIVISION_FEATURES.map((division, idx) => (
          <span
            key={division.name}
            ref={(el) => {
              labelRefs.current[idx] = el;
            }}
            data-relief-division-label={division.name}
            className="absolute top-0 left-0 text-[9px] font-medium tracking-[0.14em] text-[#241E18]/85 uppercase select-none dark:text-[#E4E2DC] dark:[text-shadow:0_1px_4px_rgba(9,10,12,0.85)] sm:text-[10px]"
            style={{ opacity: 0 }}
          >
            {division.name}
          </span>
        ))}
        <span
          ref={bayLabelRef}
          data-relief-bay-label
          className="absolute top-0 left-0 text-[9px] font-medium tracking-[0.26em] text-[#61564A]/75 uppercase italic select-none dark:text-[#B8B4AC]/70 sm:text-[10px]"
          style={{ opacity: 0 }}
        >
          Bay of Bengal
        </span>
      </div>

      {/* Floating Raycast Hover Tooltip */}
      {hoveredSpot && (
        <div
          data-relief-tooltip
          aria-hidden="true"
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC]/95 px-3 py-2 text-left shadow-sm dark:border-white/15 dark:bg-[#111317]/95"
          style={{ left: hoveredSpot.x, top: hoveredSpot.y - 10 }}
        >
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#61564A] dark:text-[#9C978E]">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: activePinHex[hoveredSpot.spot.category] ?? '#2D5A3D' }}
            />
            <span>
              {hoveredSpot.spot.category} · {hoveredSpot.spot.division}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-semibold whitespace-nowrap text-[#1E1915] dark:text-[#F2EFE9]">
            {hoveredSpot.spot.name}
          </p>
          <p className="font-mono text-[10px] text-[#61564A] tabular-nums dark:text-[#9C978E]">
            {formatCoordinates(hoveredSpot.spot.coordinates)}
          </p>
        </div>
      )}

      {/* Bottom Telemetry Bar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:bottom-4">
        <div
          data-relief-flight-meta
          className="inline-flex items-center gap-2 rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC]/95 px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.06em] text-[#1E1915] tabular-nums transition-colors duration-300 dark:border-white/10 dark:bg-[#111317]/95 dark:text-[#F2EFE9] sm:text-[11px]"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: activePinHex[focusSpot?.category] ?? '#2D5A3D' }}
            aria-hidden="true"
          />
          {showJourneyRoute && journeySpots.length >= 2 ? (
            <span>
              My Journey · {journeySpots.length} Stops · {journeyMetrics?.totalKm ?? 0} km
            </span>
          ) : (
            <span>
              {activeHub.short} → {focusSpot?.name ?? 'Bangladesh'} · {flightKm} km
            </span>
          )}
        </div>

        <span className="hidden rounded-xl border border-[rgba(46,36,26,0.12)] bg-[#FAF5EC]/95 px-2.5 py-1.5 text-[10px] font-medium text-[#61564A] transition-colors duration-300 dark:border-white/10 dark:bg-[#111317]/95 dark:text-[#9C978E] sm:inline-flex">
          Drag to Orbit · Click Pin
        </span>
      </div>

      {contextLost && (
        <div
          role="status"
          data-relief-context-lost
          className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-xl bg-[#EFE7D9]/95 px-6 text-center dark:bg-[#090A0C]/95"
        >
          <Mountain className="h-5 w-5 text-[#61564A] dark:text-[#9C978E]" strokeWidth={1.7} aria-hidden="true" />
          <p className="mt-2 font-display text-sm font-semibold text-[#1E1915] dark:text-[#F2EFE9]">
            Restoring 3D graphics context…
          </p>
          <p className="mt-1 text-xs text-[#61564A] dark:text-[#9C978E]">
            Paused cleanly during GPU reset. Will resume automatically.
          </p>
        </div>
      )}
    </div>
  );
}
