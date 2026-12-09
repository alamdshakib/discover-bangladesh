import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { gsap } from '@animations';

const FOV_DEG = 45;
const FOV_RAD = (FOV_DEG * Math.PI) / 180;
const DOCK_DIST = 6.0;
const HERO_Z = -34.0;
const BG_COLOR = 0x060709;

// 5 suspended landscape corridors staggered along Z (-5 -> -25) before docking into Hero (-34)
const DESKTOP_LAYOUT = [
  { z: -5, x: -2.28, y: 0.48, w: 2.55, h: 1.7 },
  { z: -10, x: 2.32, y: -0.52, w: 2.1, h: 2.55 },
  { z: -15, x: -2.18, y: -0.58, w: 2.5, h: 1.68 },
  { z: -20, x: 2.25, y: 0.56, w: 2.0, h: 2.45 },
  { z: -25, x: -2.05, y: 0.42, w: 2.42, h: 1.64 },
];

const MOBILE_LAYOUT = [
  { z: -5, x: -0.82, y: 0.56, w: 1.24, h: 1.54 },
  { z: -10, x: 0.84, y: -0.46, w: 1.24, h: 1.54 },
  { z: -15, x: -0.78, y: -0.58, w: 1.22, h: 1.52 },
  { z: -20, x: 0.8, y: 0.52, w: 1.22, h: 1.52 },
  { z: -25, x: -0.76, y: 0.44, w: 1.2, h: 1.48 },
];

const CORRIDOR_VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  varying vec2 vUv;
  varying float vViewDepth;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec2 centered = uv - 0.5;
    float radialCurve = 0.28 - dot(centered, centered) * 1.35;
    pos.z += uVelocity * 0.55 * radialCurve;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const CORRIDOR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uPlaneSize;
  uniform vec2 uImageSize;
  uniform float uMasterOpacity;

  varying vec2 vUv;
  varying float vViewDepth;

  vec2 coverUv(vec2 uv, vec2 planeRes, vec2 imgRes) {
    float planeAspect = planeRes.x / max(planeRes.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 ratio = vec2(1.0);
    if (planeAspect > imgAspect) {
      ratio.y = imgAspect / planeAspect;
    } else {
      ratio.x = planeAspect / imgAspect;
    }
    return (uv - 0.5) * ratio + 0.5;
  }

  void main() {
    vec2 uv = clamp(coverUv(vUv, uPlaneSize, uImageSize), 0.0, 1.0);
    vec4 tex = texture2D(uTexture, uv);

    // Distance emergence from #060709 and smooth near-lens fade before frustum clip
    float farVisibility = smoothstep(34.0, 9.5, vViewDepth);
    float nearVisibility = smoothstep(0.5, 2.6, vViewDepth);
    float distAlpha = farVisibility * nearVisibility;

    // Clean 1px architectural hairline edge sheen
    vec2 edgeDist = min(vUv, 1.0 - vUv) * uPlaneSize;
    float edgeMask = 1.0 - smoothstep(0.004, 0.012, min(edgeDist.x, edgeDist.y));
    vec3 sheenColor = mix(tex.rgb, vec3(0.92, 0.91, 0.89), edgeMask * 0.26);

    vec3 bg = vec3(0.0235, 0.0275, 0.0353); // #060709
    vec3 col = mix(bg, sheenColor, farVisibility);
    gl_FragColor = vec4(col, distAlpha * uMasterOpacity);
  }
`;

const HERO_VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  varying vec2 vUv;
  varying float vViewDepth;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec2 centered = uv - 0.5;
    float radialCurve = 0.24 - dot(centered, centered) * 1.1;
    pos.z += uVelocity * 0.42 * radialCurve;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const HERO_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec2 uViewportSize;
  uniform vec2 uImageSize;
  uniform float uMasterOpacity;
  uniform float uHeroVignette;
  uniform float uDockLock;

  varying vec2 vUv;
  varying float vViewDepth;

  vec2 coverUv(vec2 uv, vec2 boxRes, vec2 imgRes) {
    float boxAspect = boxRes.x / max(boxRes.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 ratio = vec2(1.0);
    if (boxAspect > imgAspect) {
      ratio.y = imgAspect / boxAspect;
    } else {
      ratio.x = boxAspect / imgAspect;
    }
    return (uv - 0.5) * ratio + 0.5;
  }

  void main() {
    // Mirror ReelCinemaStage.jsx resting frame (-inset-4 desktop, inset-0 mobile) * scale(1.04)
    float pad = uViewportSize.x >= 768.0 ? 32.0 : 0.0;
    vec2 boxSize = uViewportSize + vec2(pad);
    vec2 scaledSize = boxSize * 1.04;
    vec2 boxUv = (vUv - 0.5) * (uViewportSize / scaledSize) + 0.5;
    vec2 uv = clamp(coverUv(boxUv, boxSize, uImageSize), 0.0, 1.0);

    vec3 texRgb = texture2D(uTexture, uv).rgb;

    // Top-to-bottom linear scrim matching ReelCinemaStage (#0A0A0B)
    float fromTop = 1.0 - vUv.y;
    float linA = mix(0.56, 0.16, smoothstep(0.0, 0.38, fromTop));
    float linB = mix(linA, 0.34, smoothstep(0.38, 0.7, fromTop));
    float linAlpha = mix(linB, 0.88, smoothstep(0.7, 1.0, fromTop));

    // Radial vignette ellipse 85% 75% at 50% 48% matching ReelCinemaStage
    vec2 rCoord = (vec2(vUv.x, 1.0 - vUv.y) - vec2(0.5, 0.48)) / vec2(0.425, 0.375);
    float radDist = length(rCoord);
    float radAlpha = smoothstep(0.34, 1.0, radDist) * 0.64;

    vec3 vignetteTint = vec3(0.0392, 0.0392, 0.0431); // #0A0A0B
    vec3 photoWithLinear = mix(texRgb, vignetteTint, linAlpha * uHeroVignette);
    vec3 finalPhoto = mix(photoWithLinear, vignetteTint, radAlpha * uHeroVignette);

    // Subtle 1px hairline border pre-dock that dissolves cleanly at dockLock = 1.0
    vec2 pxCoord = vUv * uViewportSize;
    float edgePx = min(min(pxCoord.x, uViewportSize.x - pxCoord.x), min(pxCoord.y, uViewportSize.y - pxCoord.y));
    float borderMask = 1.0 - smoothstep(0.5, 1.6, edgePx);
    finalPhoto = mix(finalPhoto, vec3(0.94, 0.93, 0.91), borderMask * 0.22 * (1.0 - uDockLock));

    // Smooth atmospheric emergence reaching full opacity well before dock
    float farVisibility = smoothstep(44.0, 14.0, vViewDepth);
    vec3 obsidian = vec3(0.0235, 0.0275, 0.0353); // #060709
    vec3 outColor = mix(obsidian, finalPhoto, farVisibility * uMasterOpacity);

    gl_FragColor = vec4(outColor, 1.0);
  }
`;

function createImageTexture(img) {
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Full-viewport Three.js Z-Axis Photographic Camera Flight (`fixed inset-0 z-10`):
 * - 5 suspended photographic planes staggered along `z = -5..-25` with velocity-bend GLSL shader.
 * - 6th mathematical viewport-matched Hero plane at `z = -34` docking seamlessly at `z = -28` (`d = 6.0`).
 * - Disposes all GPU geometries, materials, textures, and forces WebGL context release on unmount.
 */
export function IntroTunnel3D({ heroImage, corridorItems, rigRef, onFallback }) {
  const containerRef = useRef(null);
  const onFallbackRef = useRef(onFallback);

  useEffect(() => {
    onFallbackRef.current = onFallback;
  }, [onFallback]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !heroImage) return undefined;

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return undefined;
    }

    const gl = renderer.getContext?.();
    if (!gl) {
      renderer.dispose();
      onFallbackRef.current?.();
      return undefined;
    }

    const initW = window.innerWidth || 1440;
    const initH = window.innerHeight || 900;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(BG_COLOR, 1);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG_COLOR);
    scene.fog = new THREE.FogExp2(BG_COLOR, 0.032);

    const camera = new THREE.PerspectiveCamera(FOV_DEG, initW / Math.max(initH, 1), 0.1, 80);
    camera.position.set(0, 0, rigRef.current?.cameraZ ?? 3.0);

    const sharedGeo = new THREE.PlaneGeometry(1, 1, 32, 32);
    const createdMaterials = [];
    const createdTextures = [];
    const corridorMeshes = [];

    const specs = initW < 768 ? MOBILE_LAYOUT : DESKTOP_LAYOUT;
    const corridorUniformsList = [];

    corridorItems.forEach((item, idx) => {
      const img = item?.img;
      const spec = specs[idx];
      if (!img || !spec) return;

      const tex = createImageTexture(img);
      createdTextures.push(tex);

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTexture: { value: tex },
          uPlaneSize: { value: new THREE.Vector2(spec.w, spec.h) },
          uImageSize: {
            value: new THREE.Vector2(img.naturalWidth || 1280, img.naturalHeight || 853),
          },
          uVelocity: { value: 0 },
          uMasterOpacity: { value: 0 },
        },
        vertexShader: CORRIDOR_VERTEX_SHADER,
        fragmentShader: CORRIDOR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });
      createdMaterials.push(mat);
      corridorUniformsList.push(mat.uniforms);

      const mesh = new THREE.Mesh(sharedGeo, mat);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.scale.set(spec.w, spec.h, 1);
      mesh.renderOrder = specs.length - idx;
      scene.add(mesh);
      corridorMeshes.push(mesh);
    });

    const heroTex = createImageTexture(heroImage);
    createdTextures.push(heroTex);

    const heroMat = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: heroTex },
        uViewportSize: { value: new THREE.Vector2(initW, initH) },
        uImageSize: {
          value: new THREE.Vector2(heroImage.naturalWidth || 1280, heroImage.naturalHeight || 853),
        },
        uVelocity: { value: 0 },
        uMasterOpacity: { value: 0 },
        uHeroVignette: { value: 0.25 },
        uDockLock: { value: 0 },
      },
      vertexShader: HERO_VERTEX_SHADER,
      fragmentShader: HERO_FRAGMENT_SHADER,
      transparent: false,
    });
    createdMaterials.push(heroMat);

    const heroMesh = new THREE.Mesh(sharedGeo, heroMat);
    heroMesh.position.set(0, 0, HERO_Z);
    heroMesh.renderOrder = 0;
    scene.add(heroMesh);

    const syncViewportMetrics = () => {
      const vw = Math.max(1, window.innerWidth || 1440);
      const vh = Math.max(1, window.innerHeight || 900);
      const aspect = vw / vh;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(vw, vh);

      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const heroH = 2 * Math.tan(FOV_RAD / 2) * DOCK_DIST;
      const heroW = heroH * aspect;
      heroMesh.scale.set(heroW, heroH, 1);
      heroMat.uniforms.uViewportSize.value.set(vw, vh);

      const activeSpecs = vw < 768 ? MOBILE_LAYOUT : DESKTOP_LAYOUT;
      corridorMeshes.forEach((mesh, idx) => {
        const s = activeSpecs[idx];
        if (!s) return;
        mesh.position.set(s.x, s.y, s.z);
        mesh.scale.set(s.w, s.h, 1);
        corridorUniformsList[idx]?.uPlaneSize.value.set(s.w, s.h);
      });
    };

    syncViewportMetrics();
    window.addEventListener('resize', syncViewportMetrics, { passive: true });

    // Subtle pointer drift on desktop fine-pointer devices, damped via gsap.quickTo
    const drift = { x: 0, y: 0 };
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    let driftXTo = null;
    let driftYTo = null;
    let onPointerMove = null;
    let onPointerLeave = null;

    if (isFinePointer) {
      driftXTo = gsap.quickTo(drift, 'x', { duration: 0.7, ease: 'power3.out' });
      driftYTo = gsap.quickTo(drift, 'y', { duration: 0.7, ease: 'power3.out' });

      onPointerMove = (e) => {
        const vw = Math.max(1, window.innerWidth || 1440);
        const vh = Math.max(1, window.innerHeight || 900);
        const nx = (e.clientX / vw - 0.5) * 2;
        const ny = (e.clientY / vh - 0.5) * 2;
        driftXTo(nx * 0.25);
        driftYTo(-ny * 0.22);
      };

      onPointerLeave = () => {
        driftXTo(0);
        driftYTo(0);
      };

      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave);
    }

    let rafId = 0;
    let disposed = false;

    const renderLoop = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(renderLoop);

      const rig = rigRef.current;
      const dw = rig?.driftWeight ?? 0;

      camera.position.z = rig?.cameraZ ?? 3.0;
      camera.position.x = drift.x * dw;
      camera.position.y = drift.y * dw;

      const vel = rig?.velocity ?? 0;
      const masterOp = rig?.masterOpacity ?? 1;

      for (let i = 0; i < corridorUniformsList.length; i += 1) {
        const u = corridorUniformsList[i];
        u.uVelocity.value = vel;
        u.uMasterOpacity.value = masterOp;
      }

      heroMat.uniforms.uVelocity.value = vel;
      heroMat.uniforms.uMasterOpacity.value = masterOp;
      heroMat.uniforms.uHeroVignette.value = rig?.heroVignette ?? 1.0;
      heroMat.uniforms.uDockLock.value = rig?.dockLock ?? 0.0;

      renderer.render(scene, camera);
    };

    renderLoop();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncViewportMetrics);
      if (onPointerMove) window.removeEventListener('pointermove', onPointerMove);
      if (onPointerLeave) window.removeEventListener('pointerleave', onPointerLeave);

      gsap.killTweensOf(drift);

      createdTextures.forEach((tex) => tex.dispose());
      createdMaterials.forEach((mat) => mat.dispose());
      sharedGeo.dispose();

      scene.clear();
      try {
        renderer.dispose();
        renderer.forceContextLoss?.();
      } catch {
        // Ignore cleanup errors if context is already released
      }

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [heroImage, corridorItems, rigRef]);

  return (
    <div
      ref={containerRef}
      data-intro-tunnel-canvas
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#060709]"
    />
  );
}
