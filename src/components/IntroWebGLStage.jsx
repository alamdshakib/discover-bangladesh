import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { gsap } from '@animations';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform vec2 uHeroBox;
  uniform vec2 uImageResolution;
  uniform vec2 uCardSize;
  uniform float uCardRadius;
  uniform float uProgress;
  uniform float uWave;
  uniform float uTime;
  uniform float uReveal;
  uniform float uScale;
  uniform float uVignette;

  varying vec2 vUv;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  vec2 getCoverUv(vec2 uv, vec2 boxSize, vec2 imgSize) {
    float boxAspect = boxSize.x / max(1.0, boxSize.y);
    float imgAspect = imgSize.x / max(1.0, imgSize.y);
    vec2 outUv = uv;
    if (imgAspect > boxAspect) {
      outUv.x = (uv.x - 0.5) * (boxAspect / imgAspect) + 0.5;
    } else {
      outUv.y = (uv.y - 0.5) * (imgAspect / boxAspect) + 0.5;
    }
    return clamp(outUv, 0.001, 0.999);
  }

  vec3 linearToSrgb(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    return pow(safe, vec3(1.0 / 2.2));
  }

  vec3 srgbToLinear(vec3 c) {
    vec3 safe = max(c, vec3(0.0));
    return pow(safe, vec3(2.2));
  }

  void main() {
    vec2 centeredPx = (vUv - 0.5) * uResolution;

    // 1. Archival card rect -> full edge-to-edge viewport SDF morph
    vec2 targetHalf = uResolution * 0.5 + vec2(2.0);
    vec2 halfBox = mix(uCardSize * 0.5, targetHalf, uProgress);
    float radius = mix(uCardRadius, 0.0, uProgress);
    float dist = sdRoundedBox(centeredPx, halfBox, radius);
    float maskAlpha = 1.0 - smoothstep(-0.75, 0.75, dist);

    // Beat 1 vertical mask unveil synchronized with flanking DOM frames
    if (uReveal < 0.999) {
      float topClipY = mix(-uCardSize.y * 0.5, uCardSize.y * 0.5, clamp(uReveal, 0.0, 1.0));
      maskAlpha *= smoothstep(topClipY + 0.85, topClipY - 0.85, centeredPx.y);
    }

    if (maskAlpha <= 0.001) {
      discard;
    }

    // 2. CSS-equivalent Hero framing (inset-0 md:-inset-4 + uScale + object-fit cover)
    vec2 heroUv = centeredPx / uHeroBox + 0.5;
    vec2 scaledUv = (heroUv - 0.5) / max(0.001, uScale) + 0.5;
    vec2 baseUv = getCoverUv(scaledUv, uHeroBox, uImageResolution);

    // 3. Restrained optical lens bulge + calm river-silk ripple + edge chromatic refraction (zero at uWave == 0)
    vec2 pNorm = centeredPx / max(vec2(1.0), halfBox);
    float r2 = dot(pNorm, pNorm);
    vec2 radialDir = normalize(pNorm + vec2(0.0001));

    float lensBulge = r2 * (-0.028 * uWave);
    float silkRipple =
      (sin(pNorm.y * 4.2 + uTime * 2.1) * 0.011 +
       cos(pNorm.x * 3.4 - uTime * 1.6) * 0.007) * uWave;

    vec2 displacedUv = clamp(baseUv + pNorm * lensBulge + vec2(silkRipple, silkRipple * 0.65), 0.001, 0.999);
    float edgeFactor = smoothstep(0.18, 1.15, sqrt(r2));
    vec2 chromaOffset = radialDir * (0.0032 * uWave * edgeFactor);

    vec3 photoLinear;
    if (uWave > 0.001) {
      float rCh = texture2D(uTexture, clamp(displacedUv + chromaOffset, 0.001, 0.999)).r;
      float gCh = texture2D(uTexture, displacedUv).g;
      float bCh = texture2D(uTexture, clamp(displacedUv - chromaOffset, 0.001, 0.999)).b;
      photoLinear = vec3(rCh, gCh, bCh);
    } else {
      photoLinear = texture2D(uTexture, baseUv).rgb;
    }

    // 4. Match Page 1's exact obsidian Hero gradient & radial vignettes in sRGB space
    vec3 colorSrgb = linearToSrgb(photoLinear);
    vec3 obsidian = vec3(10.0 / 255.0, 10.0 / 255.0, 11.0 / 255.0);

    float cssY = clamp(1.0 - heroUv.y, 0.0, 1.0);
    float topLin = mix(0.58, 0.18, smoothstep(0.0, 0.38, cssY));
    float midLin = mix(topLin, 0.34, smoothstep(0.38, 0.70, cssY));
    float linAlpha = mix(midLin, 0.88, smoothstep(0.70, 1.0, cssY));

    vec2 radCoord = (heroUv - vec2(0.5, 0.52)) / vec2(0.425, 0.375);
    float radAlpha = 0.62 * smoothstep(0.35, 1.0, length(radCoord));

    colorSrgb = mix(colorSrgb, obsidian, linAlpha * uVignette);
    colorSrgb = mix(colorSrgb, obsidian, radAlpha * uVignette);

    gl_FragColor = vec4(srgbToLinear(colorSrgb), maskAlpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Full-viewport Three.js orthographic quad rendering Page 1's exact Sajek Hero photograph
 * through a GPU river-silk & optical lens shader driven by GSAP uniforms.
 */
export function IntroWebGLStage({ heroImage, cardSize, uniformsRef, onFallback }) {
  const containerRef = useRef(null);
  const onFallbackRef = useRef(onFallback);

  useLayoutEffect(() => {
    onFallbackRef.current = onFallback;
  }, [onFallback]);

  // Synchronous child useLayoutEffect ensures WebGL uniforms are ready before parent SeamlessIntro starts timeline
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || !heroImage) return undefined;

    let renderer = null;
    let geometry = null;
    let material = null;
    let texture = null;
    let onTick = null;
    let onResize = null;

    try {
      const vw = Math.max(1, window.innerWidth || 1440);
      const vh = Math.max(1, window.innerHeight || 900);
      const insetPad = vw >= 768 ? 16 : 0;

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(vw, vh, false);
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;

      const canvas = renderer.domElement;
      canvas.dataset.introWebglCanvas = 'true';
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
      container.appendChild(canvas);

      texture = new THREE.Texture(heroImage);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;

      const uniforms = {
        uTexture: { value: texture },
        uResolution: { value: new THREE.Vector2(vw, vh) },
        uHeroBox: { value: new THREE.Vector2(vw + insetPad * 2, vh + insetPad * 2) },
        uImageResolution: {
          value: new THREE.Vector2(
            Math.max(1, heroImage.naturalWidth || 1280),
            Math.max(1, heroImage.naturalHeight || 853)
          ),
        },
        uCardSize: { value: new THREE.Vector2(cardSize.width, cardSize.height) },
        uCardRadius: { value: cardSize.radius ?? 12 },
        uProgress: { value: 0 },
        uWave: { value: 0 },
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uScale: { value: 1.12 },
        uVignette: { value: 0.28 },
      };

      uniformsRef.current = uniforms;

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      geometry = new THREE.PlaneGeometry(2, 2);
      material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
      renderer.render(scene, camera);

      onResize = () => {
        if (!renderer) return;
        const nw = Math.max(1, window.innerWidth || 1440);
        const nh = Math.max(1, window.innerHeight || 900);
        const pad = nw >= 768 ? 16 : 0;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(nw, nh, false);
        uniforms.uResolution.value.set(nw, nh);
        uniforms.uHeroBox.value.set(nw + pad * 2, nh + pad * 2);
        renderer.render(scene, camera);
      };
      window.addEventListener('resize', onResize, { passive: true });

      onTick = (_time, deltaMs) => {
        uniforms.uTime.value += Math.min(0.05, Math.max(0.001, (deltaMs || 16.67) * 0.001));
        renderer.render(scene, camera);
      };
      gsap.ticker.add(onTick);
    } catch {
      onFallbackRef.current?.();
      return undefined;
    }

    return () => {
      if (onResize) window.removeEventListener('resize', onResize);
      if (onTick) gsap.ticker.remove(onTick);
      if (uniformsRef.current) uniformsRef.current = null;
      geometry?.dispose();
      material?.dispose();
      texture?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement?.remove();
      }
    };
  }, [heroImage, cardSize.width, cardSize.height, cardSize.radius, uniformsRef]);

  return (
    <div
      ref={containerRef}
      data-intro-webgl-stage
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[25]"
    />
  );
}
