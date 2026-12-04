import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Minus, Navigation, Plus, Radar, RotateCcw } from 'lucide-react';
import { MEDIA } from '@animations';
import { formatCoordinates, haversineKm } from '@utils';

const LAT_MIN = 20.4;
const LAT_MAX = 26.7;
const LNG_MIN = 88.0;
const LNG_MAX = 92.8;

const PLANE_W = 11.4;
const PLANE_D = 13.6;

const CATEGORY_COLORS = {
  Hills: 0x10b981,
  Sea: 0x38bdf8,
  Forest: 0x4ade80,
  Heritage: 0xf59e0b,
};

const CATEGORY_HEX = {
  Hills: '#10b981',
  Sea: '#38bdf8',
  Forest: '#4ade80',
  Heritage: '#f59e0b',
};

const HUBS = {
  dhaka: { id: 'dhaka', label: 'From Dhaka', short: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  chattogram: { id: 'chattogram', label: 'From Chattogram', short: 'Chattogram', lat: 22.3569, lng: 91.7832 },
};

function latLngToXZ(lat, lng) {
  const nx = Math.max(0, Math.min(1, (lng - LNG_MIN) / (LNG_MAX - LNG_MIN)));
  const nz = Math.max(0, Math.min(1, (lat - LAT_MIN) / (LAT_MAX - LAT_MIN)));
  return {
    x: (nx - 0.5) * PLANE_W,
    z: (0.5 - nz) * PLANE_D,
  };
}

function gaussianPeak(x, z, cx, cz, sigmaX, sigmaZ, amp) {
  const dx = (x - cx) / sigmaX;
  const dz = (z - cz) / sigmaZ;
  return amp * Math.exp(-0.5 * (dx * dx + dz * dz));
}

/**
 * Procedural topographic elevation approximating Bangladesh's relief:
 * sculpted peaks along the Chattogram Hill Tracts (southeast) and Sylhet ridges (northeast),
 * mild Barind/Madhupur plateaus, and smooth riverine delta lowlands toward the Bay of Bengal.
 */
function getElevation(x, z) {
  const sajek = latLngToXZ(23.38, 92.29);
  const bandarban = latLngToXZ(22.05, 92.42);
  const keokradong = latLngToXZ(21.95, 92.51);
  const rangamati = latLngToXZ(22.65, 92.18);
  const sylhetEast = latLngToXZ(25.12, 92.16);
  const sreemangal = latLngToXZ(24.31, 91.73);
  const barind = latLngToXZ(24.85, 88.85);
  const madhupur = latLngToXZ(24.68, 90.08);
  const deltaCenter = latLngToXZ(23.25, 90.2);

  let elev = 0.08;
  // Southeast Chattogram Hill Tracts peaks
  elev += gaussianPeak(x, z, sajek.x, sajek.z, 0.95, 1.45, 1.55);
  elev += gaussianPeak(x, z, rangamati.x, rangamati.z, 0.85, 1.25, 1.25);
  elev += gaussianPeak(x, z, bandarban.x, bandarban.z, 0.92, 1.4, 1.85);
  elev += gaussianPeak(x, z, keokradong.x, keokradong.z, 0.72, 0.95, 1.15);

  // Northeast Sylhet & Garo-Meghalaya foothills
  elev += gaussianPeak(x, z, sylhetEast.x, sylhetEast.z, 1.35, 0.9, 1.12);
  elev += gaussianPeak(x, z, sreemangal.x, sreemangal.z, 1.05, 0.85, 0.68);

  // Barind & Madhupur terraces
  elev += gaussianPeak(x, z, barind.x, barind.z, 1.35, 1.35, 0.28);
  elev += gaussianPeak(x, z, madhupur.x, madhupur.z, 0.95, 1.15, 0.24);

  // Gentle depression along the Padma-Meghna basin & coastal Bay shelf
  elev -= gaussianPeak(x, z, deltaCenter.x, deltaCenter.z, 2.2, 2.6, 0.05);

  // Organic ridge ripples concentrated where elevation already rises
  const ripple = Math.sin(x * 1.9 + z * 0.8) * Math.cos(z * 1.6 - x * 0.6) * 0.08;
  const ridgeGain = Math.min(1, Math.max(0, (elev - 0.14) / 0.9));
  elev += ripple * (0.25 + ridgeGain * 0.9);

  // Fade gently toward southern coastal sea edge
  const southFade = z > 4.2 ? Math.max(0, 1 - (z - 4.2) / 2.6) : 1;
  return Math.max(0.02, elev * southFade);
}

function buildArcGroup(fromLat, fromLng, toSpot, colorHex) {
  const fromXZ = latLngToXZ(fromLat, fromLng);
  const toXZ = latLngToXZ(toSpot.coordinates.lat, toSpot.coordinates.lng);

  const startY = getElevation(fromXZ.x, fromXZ.z) + 0.14;
  const endY = getElevation(toXZ.x, toXZ.z) + 0.24;

  const p0 = new THREE.Vector3(fromXZ.x, startY, fromXZ.z);
  const p2 = new THREE.Vector3(toXZ.x, endY, toXZ.z);
  const dist = p0.distanceTo(p2);

  const mid = new THREE.Vector3()
    .addVectors(p0, p2)
    .multiplyScalar(0.5);
  mid.y = Math.max(startY, endY) + Math.min(3.2, 0.95 + dist * 0.28);

  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

  const group = new THREE.Group();

  const coreGeo = new THREE.TubeGeometry(curve, 52, 0.028, 8, false);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);

  const glowGeo = new THREE.TubeGeometry(curve, 52, 0.078, 8, false);
  const glowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);

  const pulseGeo = new THREE.SphereGeometry(0.11, 14, 14);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const pulseOrb = new THREE.Mesh(pulseGeo, pulseMat);
  pulseOrb.position.copy(p0);

  const haloGeo = new THREE.SphereGeometry(0.24, 14, 14);
  const haloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  pulseOrb.add(haloMesh);

  group.add(glowMesh, coreMesh, pulseOrb);

  return {
    group,
    curve,
    pulseOrb,
    hubPos: p0,
    dispose: () => {
      coreGeo.dispose();
      coreMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
    },
  };
}

/**
 * Interactive Three.js WebGL Topographic Flight Radar:
 * - Obsidian procedural Bangladesh elevation surface (CHT + Sylhet highlands, delta basins) + glowing wireframe contours.
 * - All 48 destinations plotted as color-coded glowing light beacons respecting active category filters.
 * - Three.js Raycaster hover labels & click-to-focus smooth camera easing + Dhaka/Chattogram Bézier flight arcs.
 * - Auto-paused via IntersectionObserver when offscreen or inactive (`2D Atlas`), with full WebGL resource disposal.
 */
export function AtlasTerrain3D({
  spots,
  focusSpot,
  activeCategory = null,
  onSelectSpot,
  onOpenSpot,
  active = true,
}) {
  const [hubId, setHubId] = useState('dhaka');
  const [hoveredSpot, setHoveredSpot] = useState(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const containerRef = useRef(null);
  const stateRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    wireMat: null,
    focusLight: null,
    sweepMesh: null,
    pulseRing: null,
    hubRing: null,
    beacons: new Map(),
    hitMeshes: [],
    arcHandle: null,
    inView: true,
    active,
    activeCategory,
    focusId: focusSpot?.id ?? null,
    dragging: false,
    dragDist: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    hoveredId: null,
    reduceMotion: false,
    camCurrent: { theta: 0.24, phi: 0.86, radius: 13.6, lookX: 0, lookY: 0.4, lookZ: 0.2 },
    camTarget: { theta: 0.24, phi: 0.86, radius: 13.6, lookX: 0, lookY: 0.4, lookZ: 0.2 },
  });

  const callbacksRef = useRef({ onSelectSpot, onOpenSpot });
  useEffect(() => {
    callbacksRef.current = { onSelectSpot, onOpenSpot };
  }, [onSelectSpot, onOpenSpot]);

  const activeHub = HUBS[hubId] ?? HUBS.dhaka;
  const flightKm = useMemo(() => {
    if (!focusSpot?.coordinates) return 0;
    return haversineKm(activeHub, focusSpot.coordinates);
  }, [activeHub, focusSpot]);

  // Mount & manage WebGL Renderer, procedural terrain, 48 beacons, orbit controls, and raycasting
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const st = stateRef.current;
    st.reduceMotion = window.matchMedia(MEDIA.reduceMotion).matches;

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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width0, height0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const domCanvas = renderer.domElement;
    domCanvas.setAttribute('data-atlas-3d-canvas', 'true');
    domCanvas.className = 'block h-full w-full touch-none select-none cursor-grab active:cursor-grabbing';
    container.appendChild(domCanvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04070d, 0.036);

    const camera = new THREE.PerspectiveCamera(40, width0 / height0, 0.1, 80);

    // Subtle studio lighting
    const ambient = new THREE.AmbientLight(0xb8d4e8, 0.72);
    const dirMain = new THREE.DirectionalLight(0xe2f5ee, 1.4);
    dirMain.position.set(7, 12, 6);
    const dirRim = new THREE.DirectionalLight(0x38bdf8, 0.75);
    dirRim.position.set(-8, 5, -7);
    const focusLight = new THREE.PointLight(0x10b981, 2.8, 5.5, 1.5);
    focusLight.position.set(0, 2, 0);
    scene.add(ambient, dirMain, dirRim, focusLight);

    // 1. Procedural Elevation Terrain Mesh
    const segX = 84;
    const segZ = 96;
    const terrainGeo = new THREE.PlaneGeometry(PLANE_W, PLANE_D, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const lowCol = new THREE.Color(0x05080f);
    const midCol = new THREE.Color(0x0b1929);
    const ridgeCol = new THREE.Color(0x113638);
    const peakCol = new THREE.Color(0x1a5649);
    const tempCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const y = getElevation(vx, vz);
      posAttr.setY(i, y);

      const norm = Math.min(1, y / 2.05);
      if (norm < 0.25) {
        tempCol.lerpColors(lowCol, midCol, norm / 0.25);
      } else if (norm < 0.62) {
        tempCol.lerpColors(midCol, ridgeCol, (norm - 0.25) / 0.37);
      } else {
        tempCol.lerpColors(ridgeCol, peakCol, (norm - 0.62) / 0.38);
      }
      colors[i * 3] = tempCol.r;
      colors[i * 3 + 1] = tempCol.g;
      colors[i * 3 + 2] = tempCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.22,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    scene.add(terrainMesh);

    // 2. Glowing Topographic Wireframe Contours
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });
    const wireMesh = new THREE.Mesh(terrainGeo, wireMat);
    wireMesh.position.y = 0.015;
    scene.add(wireMesh);

    // 3. Concentric Obsidian Radar Grid Rings + Rotating Sweep
    const radarGroup = new THREE.Group();
    const ringGeos = [];
    const ringMats = [];
    [2.6, 5.2, 7.6].forEach((r, idx) => {
      const rg = new THREE.RingGeometry(r - 0.016, r + 0.016, 72);
      rg.rotateX(-Math.PI / 2);
      const rm = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.16 - idx * 0.03,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      ringGeos.push(rg);
      ringMats.push(rm);
      const ringMesh = new THREE.Mesh(rg, rm);
      ringMesh.position.y = 0.02;
      radarGroup.add(ringMesh);
    });

    const sweepGeo = new THREE.RingGeometry(0.15, 7.6, 36, 1, 0, Math.PI / 7);
    sweepGeo.rotateX(-Math.PI / 2);
    const sweepMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sweepMesh = new THREE.Mesh(sweepGeo, sweepMat);
    sweepMesh.position.y = 0.025;
    radarGroup.add(sweepMesh);
    scene.add(radarGroup);

    // 4. All 48 Glowing Vertical Beacons
    const pillarBaseGeo = new THREE.CylinderGeometry(0.024, 0.038, 1, 10);
    pillarBaseGeo.translate(0, 0.5, 0);
    const crownBaseGeo = new THREE.SphereGeometry(0.075, 14, 14);
    const baseRingGeo = new THREE.RingGeometry(0.1, 0.16, 24);
    baseRingGeo.rotateX(-Math.PI / 2);
    const hitBaseGeo = new THREE.SphereGeometry(0.34, 10, 10);

    const beacons = new Map();
    const hitMeshes = [];
    const perBeaconMaterials = [];

    spots.forEach((spot) => {
      const { x, z } = latLngToXZ(spot.coordinates.lat, spot.coordinates.lng);
      const elev = getElevation(x, z);
      const hex = CATEGORY_COLORS[spot.category] ?? 0x10b981;

      const anchor = new THREE.Group();
      anchor.position.set(x, elev, z);

      const pillarMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const crownMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
      });
      const haloRingMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });

      perBeaconMaterials.push(pillarMat, crownMat, haloRingMat, hitMat);

      const pillar = new THREE.Mesh(pillarBaseGeo, pillarMat);
      pillar.scale.y = 0.52;

      const crown = new THREE.Mesh(crownBaseGeo, crownMat);
      crown.position.y = 0.55;

      const baseRing = new THREE.Mesh(baseRingGeo, haloRingMat);
      baseRing.position.y = 0.03;

      const hitSphere = new THREE.Mesh(hitBaseGeo, hitMat);
      hitSphere.position.y = 0.45;
      hitSphere.userData = { spotId: spot.id };

      anchor.add(pillar, crown, baseRing, hitSphere);
      scene.add(anchor);
      hitMeshes.push(hitSphere);
      beacons.set(spot.id, {
        spot,
        anchor,
        pillar,
        crown,
        baseRing,
        hitSphere,
        pillarMat,
        crownMat,
        haloRingMat,
        worldPos: new THREE.Vector3(x, elev, z),
      });
    });

    // Animated expanding sonar pulse ring under the focused beacon
    const pulseRingGeo = new THREE.RingGeometry(0.16, 0.24, 32);
    pulseRingGeo.rotateX(-Math.PI / 2);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
    scene.add(pulseRing);

    // Hub origin base beacon (Dhaka / Chattogram)
    const hubRingGeo = new THREE.RingGeometry(0.18, 0.28, 32);
    hubRingGeo.rotateX(-Math.PI / 2);
    const hubRingMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const hubRing = new THREE.Mesh(hubRingGeo, hubRingMat);
    scene.add(hubRing);

    st.scene = scene;
    st.camera = camera;
    st.renderer = renderer;
    st.wireMat = wireMat;
    st.focusLight = focusLight;
    st.sweepMesh = sweepMesh;
    st.pulseRing = pulseRing;
    st.hubRing = hubRing;
    st.beacons = beacons;
    st.hitMeshes = hitMeshes;

    // Raycaster & Pointer Orbit Controls
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tmpVec = new THREE.Vector3();

    const updateHovered = (clientX, clientY) => {
      const rect = domCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(ndc, camera);
      const candidates = st.activeCategory
        ? st.hitMeshes.filter((m) => beacons.get(m.userData.spotId)?.spot.category === st.activeCategory)
        : st.hitMeshes;

      const hits = raycaster.intersectObjects(candidates, false);
      const hitSpotId = hits[0]?.object?.userData?.spotId ?? null;
      st.hoveredId = hitSpotId;

      if (!hitSpotId) {
        setHoveredSpot(null);
        return null;
      }

      const b = beacons.get(hitSpotId);
      if (!b) return null;
      tmpVec.copy(b.worldPos);
      tmpVec.y += hitSpotId === st.focusId ? 1.1 : 0.65;
      tmpVec.project(camera);

      const sx = ((tmpVec.x + 1) * 0.5) * rect.width;
      const sy = ((-tmpVec.y + 1) * 0.5) * rect.height;
      const clampedX = Math.max(90, Math.min(rect.width - 90, sx));
      const clampedY = Math.max(76, Math.min(rect.height - 96, sy));

      setHoveredSpot({
        spot: b.spot,
        x: clampedX,
        y: clampedY,
      });
      return b.spot;
    };

    const onPointerDown = (e) => {
      st.dragging = true;
      st.dragDist = 0;
      st.lastPointerX = e.clientX;
      st.lastPointerY = e.clientY;
      domCanvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (st.dragging) {
        const dx = e.clientX - st.lastPointerX;
        const dy = e.clientY - st.lastPointerY;
        st.dragDist += Math.hypot(dx, dy);
        st.lastPointerX = e.clientX;
        st.lastPointerY = e.clientY;

        st.camTarget.theta -= dx * 0.0072;
        st.camTarget.phi = Math.max(0.42, Math.min(1.22, st.camTarget.phi - dy * 0.0062));
        setHoveredSpot(null);
        return;
      }
      if (e.pointerType === 'mouse') {
        updateHovered(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e) => {
      if (!st.dragging) return;
      st.dragging = false;
      if (domCanvas.hasPointerCapture?.(e.pointerId)) {
        domCanvas.releasePointerCapture(e.pointerId);
      }
      if (st.dragDist < 6) {
        const hit = updateHovered(e.clientX, e.clientY);
        if (hit) {
          if (hit.id === st.focusId) {
            callbacksRef.current.onOpenSpot?.(hit.id);
          } else {
            callbacksRef.current.onSelectSpot?.(hit.id);
          }
        }
      }
    };

    const onPointerLeave = () => {
      st.dragging = false;
      st.hoveredId = null;
      setHoveredSpot(null);
    };

    domCanvas.addEventListener('pointerdown', onPointerDown);
    domCanvas.addEventListener('pointermove', onPointerMove, { passive: true });
    domCanvas.addEventListener('pointerup', onPointerUp);
    domCanvas.addEventListener('pointercancel', onPointerLeave);
    domCanvas.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver keeping canvas razor sharp
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box || box.width <= 0 || box.height <= 0) return;
      camera.aspect = box.width / box.height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(box.width, box.height);
    });
    ro.observe(container);

    // Render loop strictly gated by active prop + IntersectionObserver
    let rafId = 0;
    let arcProgress = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      if (!st.inView || !st.active) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      // Subtle idle rotation when not dragging or inspecting a beacon
      if (!st.dragging && !st.hoveredId && !st.reduceMotion) {
        st.camTarget.theta += 0.08 * dt;
      }

      // Smooth damped camera lerp toward target spherical coordinates
      const c = st.camCurrent;
      const t = st.camTarget;
      const lerp = 1 - Math.exp(-6.5 * dt);
      c.theta += (t.theta - c.theta) * lerp;
      c.phi += (t.phi - c.phi) * lerp;
      c.radius += (t.radius - c.radius) * lerp;
      c.lookX += (t.lookX - c.lookX) * lerp;
      c.lookY += (t.lookY - c.lookY) * lerp;
      c.lookZ += (t.lookZ - c.lookZ) * lerp;

      const sinPhi = Math.sin(c.phi);
      camera.position.set(
        c.lookX + c.radius * sinPhi * Math.sin(c.theta),
        c.lookY + c.radius * Math.cos(c.phi),
        c.lookZ + c.radius * sinPhi * Math.cos(c.theta)
      );
      camera.lookAt(c.lookX, c.lookY, c.lookZ);

      // Gentle radar sweep rotation & focused beacon pulse
      if (st.sweepMesh && !st.reduceMotion) {
        st.sweepMesh.rotation.y -= 0.65 * dt;
      }

      if (st.pulseRing && !st.reduceMotion) {
        const wave = (now * 0.00095) % 1;
        const s = 1 + wave * 2.4;
        st.pulseRing.scale.set(s, s, 1);
        pulseRingMat.opacity = (1 - wave) * 0.72;
      }

      // Animate traveling pulse orb along Dhaka/Chattogram flight arc
      if (st.arcHandle?.curve && st.arcHandle?.pulseOrb) {
        arcProgress = st.reduceMotion ? 0.55 : (arcProgress + dt * 0.52) % 1;
        st.arcHandle.curve.getPoint(arcProgress, tmpVec);
        st.arcHandle.pulseOrb.position.copy(tmpVec);
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!rafId && st.inView && st.active) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        st.inView = Boolean(entries[0]?.isIntersecting);
        startLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    // Export control hook so active-state effect can wake up RAF immediately
    st.wakeLoop = startLoop;
    startLoop();

    return () => {
      st.wakeLoop = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();

      domCanvas.removeEventListener('pointerdown', onPointerDown);
      domCanvas.removeEventListener('pointermove', onPointerMove);
      domCanvas.removeEventListener('pointerup', onPointerUp);
      domCanvas.removeEventListener('pointercancel', onPointerLeave);
      domCanvas.removeEventListener('pointerleave', onPointerLeave);

      st.arcHandle?.dispose();
      if (st.arcHandle?.group) scene.remove(st.arcHandle.group);
      st.arcHandle = null;

      terrainGeo.dispose();
      terrainMat.dispose();
      wireMat.dispose();
      ringGeos.forEach((g) => g.dispose());
      ringMats.forEach((m) => m.dispose());
      sweepGeo.dispose();
      sweepMat.dispose();
      pillarBaseGeo.dispose();
      crownBaseGeo.dispose();
      baseRingGeo.dispose();
      hitBaseGeo.dispose();
      perBeaconMaterials.forEach((m) => m.dispose());
      pulseRingGeo.dispose();
      pulseRingMat.dispose();
      hubRingGeo.dispose();
      hubRingMat.dispose();

      renderer.dispose();
      if (domCanvas.parentNode === container) {
        container.removeChild(domCanvas);
      }
      beacons.clear();
      st.scene = null;
      st.camera = null;
      st.renderer = null;
    };
  }, [spots]);

  // Wake / pause RAF loop immediately when toggling between 2D Atlas & 3D Radar
  useEffect(() => {
    stateRef.current.active = active;
    if (active) {
      stateRef.current.wakeLoop?.();
    }
  }, [active]);

  // Sync beacons, contour tint, camera target, and animated 3D flight arc whenever focus/category/hub updates
  useEffect(() => {
    const st = stateRef.current;
    st.activeCategory = activeCategory;
    st.focusId = focusSpot?.id ?? null;

    const accentHex = activeCategory
      ? CATEGORY_COLORS[activeCategory] ?? 0x10b981
      : CATEGORY_COLORS[focusSpot?.category] ?? 0x10b981;

    if (st.wireMat) {
      st.wireMat.color.setHex(accentHex);
    }

    st.beacons.forEach((b, id) => {
      const isFocus = id === focusSpot?.id;
      const dimmed = Boolean(activeCategory && b.spot.category !== activeCategory);
      const height = isFocus ? 1.18 : dimmed ? 0.24 : 0.5;

      b.pillar.scale.y = height;
      b.crown.position.y = height + 0.04;
      b.crown.scale.setScalar(isFocus ? 1.55 : dimmed ? 0.65 : 1);
      b.baseRing.scale.setScalar(isFocus ? 1.7 : 1);

      b.pillarMat.opacity = isFocus ? 0.96 : dimmed ? 0.1 : 0.68;
      b.crownMat.opacity = isFocus ? 1 : dimmed ? 0.14 : 0.88;
      b.haloRingMat.opacity = isFocus ? 0.9 : dimmed ? 0.08 : 0.45;
    });

    const focusedBeacon = focusSpot ? st.beacons.get(focusSpot.id) : null;
    if (focusedBeacon) {
      if (st.pulseRing) {
        st.pulseRing.position.copy(focusedBeacon.worldPos);
        st.pulseRing.position.y += 0.045;
        st.pulseRing.material.color.setHex(accentHex);
      }
      if (st.focusLight) {
        st.focusLight.position.set(focusedBeacon.worldPos.x, focusedBeacon.worldPos.y + 1.8, focusedBeacon.worldPos.z);
        st.focusLight.color.setHex(accentHex);
      }
      st.camTarget.lookX = focusedBeacon.worldPos.x * 0.42;
      st.camTarget.lookY = focusedBeacon.worldPos.y * 0.35 + 0.3;
      st.camTarget.lookZ = focusedBeacon.worldPos.z * 0.42;
    }

    // Rebuild 3D QuadraticBezier flight arc from active hub (Dhaka / Chattogram) to focusSpot
    if (st.scene && focusSpot) {
      if (st.arcHandle) {
        st.scene.remove(st.arcHandle.group);
        st.arcHandle.dispose();
        st.arcHandle = null;
      }
      const nextArc = buildArcGroup(activeHub.lat, activeHub.lng, focusSpot, accentHex);
      st.scene.add(nextArc.group);
      st.arcHandle = nextArc;

      if (st.hubRing) {
        st.hubRing.position.set(nextArc.hubPos.x, nextArc.hubPos.y - 0.1, nextArc.hubPos.z);
      }
    }
  }, [focusSpot, activeCategory, activeHub]);

  const adjustZoom = (delta) => {
    stateRef.current.camTarget.radius = Math.max(7.5, Math.min(19.5, stateRef.current.camTarget.radius + delta));
  };

  const resetOrbit = () => {
    stateRef.current.camTarget.theta = 0.24;
    stateRef.current.camTarget.phi = 0.86;
    stateRef.current.camTarget.radius = 13.6;
  };

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[460px] flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#04070d] p-6 text-center text-white">
        <Radar className="h-8 w-8 text-emerald-400" strokeWidth={1.8} />
        <p className="mt-3 font-display text-lg font-bold">3D WebGL Radar Unavailable</p>
        <p className="mt-1 max-w-xs text-xs text-slate-400">
          This browser context disabled hardware WebGL. Switch back to 2D Atlas above for full interactive exploration.
        </p>
      </div>
    );
  }

  return (
    <div
      data-atlas-3d-wrap
      data-radar-active={active ? 'true' : 'false'}
      className="relative h-full w-full overflow-hidden rounded-3xl bg-[#04070d] text-white"
      style={{
        backgroundImage:
          'radial-gradient(62% 52% at 50% 45%, rgba(16, 185, 129, 0.14) 0%, rgba(15, 23, 42, 0.45) 55%, rgba(4, 7, 13, 1) 100%)',
      }}
    >
      {/* Top HUD Bar: Dhaka / Chattogram Hub Switcher + Zoom/Reset Orbit Controls */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
        <div
          role="group"
          aria-label="Select flight arc origin hub"
          data-radar-hub-toggle
          className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-black/65 p-1 backdrop-blur-md"
        >
          {Object.values(HUBS).map((hub) => {
            const on = hubId === hub.id;
            return (
              <button
                key={hub.id}
                type="button"
                data-radar-hub={hub.id}
                data-cursor="magnetic"
                aria-pressed={on}
                onClick={() => setHubId(hub.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors active:scale-95 ${
                  on ? 'bg-white text-[#04070d]' : 'text-white/70 hover:text-white'
                }`}
              >
                <Navigation className="h-3 w-3" strokeWidth={2.2} />
                <span>{hub.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="3D Radar orbit zoom controls"
          className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/15 bg-black/65 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => adjustZoom(-2)}
            aria-label="Zoom 3D radar in"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 active:scale-95 sm:h-8 sm:w-8"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            data-cursor="magnetic"
            onClick={() => adjustZoom(2)}
            aria-label="Zoom 3D radar out"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 active:scale-95 sm:h-8 sm:w-8"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
          <button
            type="button"
            data-cursor="magnetic"
            onClick={resetOrbit}
            aria-label="Reset 3D radar orbit"
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 active:scale-95 sm:h-8 sm:w-8"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="relative z-10 h-full w-full" />

      {/* Floating Raycast Hover Tooltip */}
      {hoveredSpot && (
        <div
          data-radar-tooltip
          aria-hidden="true"
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-full rounded-2xl border border-white/20 bg-black/80 px-3 py-2 text-left shadow-xl backdrop-blur-md"
          style={{ left: hoveredSpot.x, top: hoveredSpot.y - 10 }}
        >
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold tracking-[0.16em] text-white/65 uppercase">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: CATEGORY_HEX[hoveredSpot.spot.category] ?? '#10b981' }}
            />
            <span>
              {hoveredSpot.spot.category} · {hoveredSpot.spot.division}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-bold whitespace-nowrap text-white">{hoveredSpot.spot.name}</p>
          <p className="font-mono text-[10px] text-white/55 tabular-nums">
            {formatCoordinates(hoveredSpot.spot.coordinates)}
          </p>
        </div>
      )}

      {/* Bottom Telemetry Bar: Real Haversine Distance + Orbit Hint */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:bottom-4">
        <div
          data-radar-flight-meta
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.15em] text-white/90 uppercase backdrop-blur-md tabular-nums sm:text-[11px]"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: CATEGORY_HEX[focusSpot?.category] ?? '#10b981' }}
            aria-hidden="true"
          />
          <span>
            {activeHub.short} → {focusSpot?.name ?? 'Bengal'} · {flightKm} km
          </span>
        </div>

        <span className="hidden rounded-full border border-white/10 bg-black/55 px-3 py-1.5 font-mono text-[10px] tracking-[0.14em] text-white/60 uppercase backdrop-blur-md sm:inline-flex">
          Drag to Orbit · Click Beacon
        </span>
      </div>
    </div>
  );
}
