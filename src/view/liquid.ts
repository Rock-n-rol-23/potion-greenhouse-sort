/** Liquid in one flask: a quad with a shader. Layers, waves, bubbles and glow are drawn per pixel. */

import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js';
import { POTION, toRgb } from './art/colors';
import { surfaceOffset, volumeOf, type Tube } from './liquid-math';

const VERTEX = /* glsl */ `
#version 300 es
in vec2 aPosition;
out vec2 vPos;
out float vAlpha;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform vec4 uWorldColorAlpha;
uniform mat3 uTransformMatrix;
uniform vec4 uColor;

void main() {
  mat3 matrix = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((matrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPos = vec2(aPosition.x, -aPosition.y);
  vAlpha = uColor.a * uWorldColorAlpha.a;
}
`;

const FRAGMENT = /* glsl */ `
#version 300 es
precision highp float;
in vec2 vPos;
in float vAlpha;
out vec4 finalColor;

uniform vec4 uTube;     // half width, bottom radius, pixel size, seed
uniform vec4 uSurface;  // normal x, normal y, wave height, number of bands
uniform vec4 uTops;     // tops of the bands along the normal
uniform vec4 uHidden;   // 1 = hidden band, 0 = open
uniform vec4 uFx;       // time, glow, flash, unused
uniform vec3 uBands[4]; // colours, bottom first

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  float hw = uTube.x;
  float r = uTube.y;
  float px = uTube.z;
  float seed = uTube.w;
  float time = uFx.x;
  float glow = uFx.y;
  int bands = int(uSurface.w + 0.5);
  if (bands == 0) discard;

  vec2 p = vPos;
  vec2 q = vec2(abs(p.x) - (hw - r), r - p.y);
  float wall = p.y < r ? length(max(q, 0.0)) - r : abs(p.x) - hw;

  vec2 n = uSurface.xy;
  float s = dot(p, n);
  float along = dot(p, vec2(n.y, -n.x));
  float wave = uSurface.z * (
    0.62 * sin(along * 0.26 + time * 12.0 + seed) + 0.38 * sin(along * 0.15 - time * 8.0)
  );

  float top = uTops[bands - 1];
  float edge = 1.0 - smoothstep(-px, px, s - top - wave);
  float mask = (1.0 - smoothstep(-px, px, wall)) * edge * vAlpha;
  if (mask < 0.003) discard;

  vec3 col = uBands[0];
  float hidden = uHidden[0];
  float low = 0.0;
  float high = uTops[0];
  for (int i = 1; i < 4; i++) {
    if (i >= bands) break;
    float border = uTops[i - 1] + wave * 0.35;
    float m = smoothstep(-px, px, s - border);
    col = mix(col, uBands[i], m);
    hidden = mix(hidden, uHidden[i], m);
    if (s > border) {
      low = uTops[i - 1];
      high = uTops[i];
    }
  }

  float x = p.x / hw;
  float v = clamp((s - low) / max(high - low, 1.0), 0.0, 1.0);

  // Glass-like volume: darker walls, a soft light streak, lighter towards the band top.
  vec3 lit = col * (0.84 + 0.2 * v) * (1.0 - 0.26 * pow(abs(x), 3.0));
  lit += (0.10 + 0.10 * col) * exp(-pow((x + 0.4) / 0.2, 2.0));
  float drift = noise(vec2(p.x * 0.07 + seed * 3.0, p.y * 0.05 - time * 0.22));
  lit += col * (drift - 0.5) * 0.14;

  // Thin light line under the surface of every band.
  float gap = high + (high == top ? wave : wave * 0.35) - s;
  float rim = smoothstep(0.0, px * 1.5, gap) * (1.0 - smoothstep(1.4, 3.4, gap));
  lit = mix(lit, mix(col, vec3(1.0), 0.62), rim * (high == top ? 0.75 : 0.34));

  for (int k = 0; k < 4; k++) {
    float id = seed + float(k) * 1.618;
    float rise = fract(time * (0.09 + 0.07 * fract(id * 3.1)) + fract(id * 7.7));
    vec2 at = vec2(
      (fract(id * 5.3) - 0.5) * hw * 1.25 + sin(time * 1.4 + id * 9.0) * 1.4,
      rise * top
    );
    float size = 0.9 + 1.4 * fract(id * 2.3);
    float bubble = 1.0 - smoothstep(size - px, size + px, length(p - at));
    lit += bubble * 0.2 * (1.0 - rise * rise);
  }

  // Unknown layers: dark ink with slow swirls. While it opens, the ink dissolves in patches.
  float grain = noise(p * 0.22 + seed);
  float dark = smoothstep(grain - 0.1, grain + 0.1, hidden * 1.24 - 0.12);
  float swirl = noise(p * 0.11 + vec2(time * 0.22, -time * 0.3) + seed);
  vec3 ink = mix(vec3(0.13, 0.16, 0.25), vec3(0.27, 0.30, 0.45), swirl);
  ink *= 1.0 - 0.3 * pow(abs(x), 3.0);
  ink += rim * 0.10;
  lit = mix(lit, ink, dark);
  lit += col * dark * (1.0 - dark) * 2.2 * step(0.001, 1.0 - hidden);

  if (glow > 0.0) {
    lit += glow * (0.05 + 0.04 * sin(time * 2.2 + p.y * 0.05 + seed));
    float band = p.x + p.y * 0.4 - (mod(time * 70.0 + seed * 50.0, 420.0) - 90.0);
    lit += glow * 0.24 * exp(-band * band / 70.0);
    for (int k = 0; k < 5; k++) {
      float id = seed * 2.0 + float(k) * 2.399;
      vec2 at = vec2((fract(id * 4.1) - 0.5) * hw * 1.4, (0.1 + 0.8 * fract(id * 1.7)) * top);
      vec2 d = abs(p - at);
      float pulse = pow(max(0.0, sin(time * 2.1 + id * 5.0)), 10.0);
      float star = max(0.0, 1.0 - (d.x + d.y) * 0.3) + 0.6 * max(0.0, 1.0 - min(d.x, d.y) * 1.6 - max(d.x, d.y) * 0.22);
      lit += glow * star * pulse * 0.9;
    }
  }
  lit = mix(lit, vec3(1.0), uFx.z * 0.75);

  finalColor = vec4(clamp(lit, 0.0, 1.0) * mask, mask);
}
`;

let program: GlProgram | null = null;

export interface LiquidState {
  /** Colour ids from the bottom to the top. */
  layers: readonly number[];
  /** 1 = hidden, 0 = open; values in between while a layer opens. */
  hidden: readonly number[];
  /** Total filling in layers. A fractional part means that the top layer is being poured. */
  level: number;
}

let seedCounter = 0.37;

export class Liquid extends Mesh<MeshGeometry, Shader> {
  private readonly uniforms: UniformGroup;
  /** Angle between the flask axis and the surface normal. */
  tilt = 0;
  wave = 0;
  private readonly tops = [0, 0, 0, 0];

  constructor(readonly tube: Tube) {
    program ??= GlProgram.from({ name: 'liquid', vertex: VERTEX, fragment: FRAGMENT });
    const w = tube.halfWidth + 1;
    const h = tube.lip + 1;
    seedCounter = (seedCounter * 1.618 + 0.13) % 10;
    const uniforms = new UniformGroup({
      uTube: {
        value: new Float32Array([tube.halfWidth, tube.radius, 0.5, seedCounter]),
        type: 'vec4<f32>',
      },
      uSurface: { value: new Float32Array([0, 1, 0, 0]), type: 'vec4<f32>' },
      uTops: { value: new Float32Array(4), type: 'vec4<f32>' },
      uHidden: { value: new Float32Array(4), type: 'vec4<f32>' },
      uFx: { value: new Float32Array(4), type: 'vec4<f32>' },
      uBands: { value: new Float32Array(12), type: 'vec3<f32>', size: 4 },
    });
    super({
      geometry: new MeshGeometry({
        positions: new Float32Array([-w, -h, w, -h, w, 1, -w, 1]),
        uvs: new Float32Array(8),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({ glProgram: program, resources: { liquid: uniforms } }),
    });
    this.uniforms = uniforms;
  }

  private value(name: string): Float32Array {
    return (this.uniforms.uniforms as Record<string, Float32Array>)[name]!;
  }

  setPixelSize(px: number): void {
    this.value('uTube')[2] = px;
  }

  set time(t: number) {
    this.value('uFx')[0] = t;
  }

  set glow(v: number) {
    this.value('uFx')[1] = v;
  }

  /** Whole-flask white flash, 0..1. */
  set flash(v: number) {
    this.value('uFx')[2] = v;
  }

  /** Recomputes the bands. Call after the contents, the tilt or the wave change. */
  apply(state: LiquidState): void {
    const { layers, hidden, level } = state;
    const tops = this.value('uTops');
    const shade = this.value('uHidden');
    const colors = this.value('uBands');
    const surface = this.value('uSurface');
    const upright = Math.abs(this.tilt) < 0.002;
    let bands = 0;
    for (let i = 0; i < layers.length && i < level; i++) {
      const height = Math.min(i + 1, level);
      const top = upright
        ? height * this.tube.unit
        : surfaceOffset(this.tube, this.tilt, volumeOf(this.tube, height));
      this.tops[i] = top;
      const h = hidden[i] ?? 0;
      // Neighbours of the same colour flow together; hidden layers stay separate.
      if (bands > 0 && layers[i] === layers[i - 1] && h === 0 && hidden[i - 1] === 0) {
        tops[bands - 1] = top;
        continue;
      }
      const [r, g, b] = toRgb(POTION[layers[i]!]!);
      colors.set([r / 255, g / 255, b / 255], bands * 3);
      shade[bands] = h;
      tops[bands] = top;
      bands++;
    }
    surface[0] = -Math.sin(this.tilt);
    surface[1] = Math.cos(this.tilt);
    surface[2] = this.wave;
    surface[3] = bands;
  }

  /** Height of the middle of layer `i` on the flask axis. */
  layerCenter(i: number): number {
    const lower = i > 0 ? this.tops[i - 1]! : 0;
    return (lower + this.tops[i]!) / 2 / Math.cos(this.tilt);
  }
}
