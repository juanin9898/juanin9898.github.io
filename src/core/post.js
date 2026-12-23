import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Soft watercolor / anime background grade applied in linear HDR before OutputPass.
const WatercolorGradeShader = {
  name: 'WatercolorGradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uPaper: { value: 1.0 },
    uSaturation: { value: 1.08 },
    uLift: { value: 0.018 },
    uWarmth: { value: 0.035 },
    uVignette: { value: 0.32 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uPaper;
    uniform float uSaturation;
    uniform float uLift;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float valueNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec3 src = texture2D(tDiffuse, vUv).rgb;
      src = max(src, vec3(0.0));

      // High-key watercolor lift: shadows drift gently toward sea-glass teal,
      // highlights stay creamy and warm.
      float luma = dot(src, vec3(0.2126, 0.7152, 0.0722));
      float shadowW = (1.0 - smoothstep(0.02, 0.52, luma));
      vec3 col = src;
      col += vec3(-0.004, 0.020, 0.028) * shadowW * 0.9;
      col += vec3(0.010, 0.014, 0.010) * uLift;

      // Saturation, slightly stronger in the midtones where the sea-glass color lives.
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float sat = uSaturation + 0.05 * smoothstep(0.15, 0.65, l2) * (1.0 - smoothstep(0.75, 1.2, l2));
      col = mix(vec3(l2), col, sat);

      // Warm golden light in highlights (sunlit white paint, rain streaks, brass).
      float hi = smoothstep(0.42, 1.0, l2);
      col += vec3(0.060, 0.036, -0.014) * hi * uWarmth;

      // Airy paper border: corners lift to pale sunlit wash rather than darkening.
      vec2 q = vUv - 0.5;
      float r = length(q * vec2(1.0, 0.82)) * 1.7;
      float border = smoothstep(0.78, 1.32, r);
      vec3 paper = vec3(0.83, 0.96, 0.95);
      col = mix(col, paper, border * uVignette * 0.55);

      // Cold-press watercolor paper grain, very faint and static (plus a whisper of drift).
      vec2 px = floor(vUv * vec2(960.0, 540.0));
      float grain = valueNoise(px * 0.42) * 0.65 + valueNoise(px * 1.17 + 7.1) * 0.35;
      float blotch = valueNoise(vUv * vec2(9.0, 5.5) + vec2(uTime * 0.012, 0.0));
      col *= 1.0 + ((grain - 0.5) * 0.045 + (blotch - 0.5) * 0.035) * uPaper;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

export function createPostPipeline(renderer, scene, camera) {
  const pr = renderer.getPixelRatio();
  const logical = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType,
    samples: pr > 1.25 ? 2 : 4,
  });

  const composer = new EffectComposer(renderer, target);
  // EffectComposer derives _width/_height from the supplied render target;
  // reset them to logical pixels before applying the pixel ratio.
  composer._width = logical.x;
  composer._height = logical.y;
  composer.setPixelRatio(pr);
  composer.setSize(logical.x, logical.y);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloom = new UnrealBloomPass(new THREE.Vector2(logical.x * pr * 0.5, logical.y * pr * 0.5), 0.24, 0.62, 0.9);
  // Bloom is a soft glow: run its mip chain at half resolution for performance.
  const bloomSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomSetSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5)));
  bloom.threshold = 0.92;
  bloom.strength = 0.2;
  bloom.radius = 0.62;
  composer.addPass(bloom);

  const grade = new ShaderPass(WatercolorGradeShader);
  composer.addPass(grade);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  function setSize(w, h) {
    const newPr = renderer.getPixelRatio();
    composer._pixelRatio = newPr;
    composer.setSize(w, h);
  }

  return { composer, bloom, grade, renderPass, outputPass, setSize };
}
