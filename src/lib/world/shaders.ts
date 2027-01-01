export const noise = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03) + 0.125 * vnoise(p * 4.1); }`;

// Backdrop: dark, with slow coloured haze
export const skyVertex = /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const skyFragment = /* glsl */ `
  uniform vec3 uA, uB; uniform float uTime; varying vec3 vDir; ${noise}
  void main() {
    vec3 d = normalize(vDir);
    float n = fbm(d * 2.3 + vec3(0.0, uTime * 0.015, 0.0)), m = fbm(d * 3.1 + 7.0 - uTime * 0.01);
    vec3 c = vec3(0.0035, 0.006, 0.011) + uA * pow(n * 1.25, 4.0) * 0.8 + uB * pow(m * 1.25, 4.0) * 0.8;
    gl_FragColor = vec4(c, 1.0);
  }`;

// Dust and sparks around the stack
export const dustVertex = /* glsl */ `
  attribute vec4 aSeed; attribute vec3 aColor;
  uniform float uTime, uSize, uVel, uForm, uMax; uniform vec2 uMouse; uniform float uAspect;
  varying vec3 vColor; varying float vA;
  void main() {
    vec3 p = position;
    float r = length(p.xz);
    float a = uTime * (0.05 + 0.08 * aSeed.x) / (0.35 + r * 0.25) + uVel * 0.35 * aSeed.y;
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p += 0.22 * vec3(sin(uTime * 0.5 + p.y * 1.7 + aSeed.y * 6.0), sin(uTime * 0.37 + p.x * 1.9 + aSeed.z * 6.0), cos(uTime * 0.43 + p.y * 1.3 + aSeed.w * 6.0));
    // Opening: everything gathers out of a wide cloud
    float f = clamp(uForm * 1.6 - aSeed.w * 0.6, 0.0, 1.0); f = 1.0 - pow(1.0 - f, 3.0);
    vec3 far = normalize(p * vec3(1.0, 0.15, 1.0) + 0.001) * (7.0 + 9.0 * aSeed.z) + vec3(0.0, p.y + (aSeed.x - 0.5) * 9.0, 0.0);
    p = mix(far, p, f);
    p.xz *= 1.0 + abs(uVel) * 0.5 * aSeed.z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 d = (clip.xy / clip.w - uMouse) * vec2(uAspect, 1.0);
    float near = smoothstep(0.42, 0.0, length(d));
    mv.xy += normalize(d + 0.0001) * near * 0.75;
    gl_Position = projectionMatrix * mv;
    float big = step(0.988, aSeed.x);
    gl_PointSize = min(uMax * (1.0 + big * 3.0), uSize * (0.35 + aSeed.z * 1.1 + big * 5.0) / -mv.z);
    float tw = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed.y * 2.5) + aSeed.w * 40.0);
    vA = mix(tw, 0.1, big) * smoothstep(0.6, 2.4, -mv.z) * smoothstep(26.0, 9.0, -mv.z);
    vColor = aColor * (1.0 + near * 1.5);
  }`;
export const dustFragment = /* glsl */ `
  varying vec3 vColor; varying float vA;
  void main() { float d = length(gl_PointCoord - 0.5); float s = smoothstep(0.5, 0.12, d); if (s * vA < 0.004) discard; gl_FragColor = vec4(vColor * s * vA, 1.0); }`;

// Warm haze: soft moving smoke on a few camera-facing cards
export const hazeVertex = /* glsl */ `
  attribute vec3 aAt; attribute vec4 aKind; uniform float uTime; varying vec2 vUv; varying vec4 vKind; varying float vFade;
  void main() {
    vUv = uv; vKind = aKind;
    vec4 mv = modelViewMatrix * vec4(aAt, 1.0);
    mv.xy += position.xy * aKind.x;
    vFade = smoothstep(2.5, 6.0, -mv.z) * smoothstep(24.0, 12.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
export const hazeFragment = /* glsl */ `
  uniform float uTime; uniform vec3 uCols[3]; varying vec2 vUv; varying vec4 vKind; varying float vFade; ${noise}
  void main() {
    vec2 q = vUv - 0.5;
    float fall = smoothstep(0.5, 0.05, length(q)); if (fall * vFade < 0.003) discard;
    float n = fbm(vec3(q * 4.0 + fbm(vec3(q * 3.0, uTime * 0.05 + vKind.y)) * 2.2, vKind.y * 9.0 + uTime * 0.04));
    vec3 c = vKind.z < 0.5 ? uCols[0] : vKind.z < 1.5 ? uCols[1] : uCols[2];
    gl_FragColor = vec4(c * pow(max(n - 0.24, 0.0) * 1.9, 2.0) * fall * vFade * vKind.w, 1.0);
  }`;

// Coolant inside its tube: starts cold at the top and is hot by the bottom
export const flowVertex = /* glsl */ `
  varying vec2 vUv; varying vec3 vN, vV, vP;
  void main() { vUv = uv; vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
export const flowFragment = /* glsl */ `
  uniform float uTime, uGlass, uScan, uRep; varying vec2 vUv; varying vec3 vN, vV, vP; ${noise}
  void main() {
    if (vP.y < uScan) discard;
    float t = vUv.x, e = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    vec3 cold = vec3(0.05, 0.55, 1.0), mid = vec3(0.45, 0.18, 1.0), hot = vec3(1.0, 0.3, 0.05);
    vec3 c = t < 0.5 ? mix(cold, mid, smoothstep(0.1, 0.5, t)) : mix(mid, hot, smoothstep(0.5, 0.85, t));
    if (uGlass > 0.5) { float rim = pow(e, 2.6); gl_FragColor = vec4(mix(vec3(0.5, 0.75, 1.0), c, 0.35) * rim * 0.9, rim); return; }
    float n = vnoise(vec3(t * 420.0 * uRep - uTime * 2.6, vUv.y * 5.0, uTime * 0.4)), pulse = pow(0.5 + 0.5 * sin(t * 150.0 * uRep - uTime * 2.4), 12.0);
    gl_FragColor = vec4(c * (0.22 + 1.1 * n * n + 2.4 * pulse), 1.0);
  }`;

// Picture inside a glass panel
export const panelVertex = /* glsl */ `varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
export const panelFragment = /* glsl */ `
  uniform sampler2D uMap; uniform float uTime, uOn, uHover, uRatio; uniform vec3 uTint; varying vec2 vUv; varying vec3 vN, vV; ${noise}
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uRatio, 1.0), b = vec2(uRatio, 1.0) * 0.5 - 0.06;
    float d = length(max(abs(p) - b, 0.0)) - 0.06;
    float mask = smoothstep(0.004, -0.004, d); if (mask < 0.01) discard;
    vec2 w = vec2(vnoise(vec3(vUv * 5.0, uTime * 0.25)), vnoise(vec3(vUv * 5.0 + 9.0, uTime * 0.25))) - 0.5;
    vec2 uv = vUv + w * (0.012 + 0.03 * (1.0 - uOn) + 0.012 * uHover);
    float s = 0.0035 + 0.006 * (1.0 - uOn);
    vec3 img = vec3(texture2D(uMap, uv + vec2(s, 0.0)).r, texture2D(uMap, uv).g, texture2D(uMap, uv - vec2(s, 0.0)).b);
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
    vec3 film = 0.5 + 0.5 * cos(6.283 * (f * 1.6 + vUv.x * 0.5 + vUv.y * 0.35 + uTime * 0.03 + vec3(0.0, 0.33, 0.67)));
    float edge = smoothstep(-0.07, 0.0, d);
    vec3 c = img * (0.34 + 0.34 * uOn + 0.15 * uHover) + uTint * 0.035 + film * (0.045 + 0.35 * edge + f * 0.3);
    gl_FragColor = vec4(c, mask * (0.8 + 0.2 * edge));
  }`;

// Coolant pool: mirror with ripples
export const poolVertex = /* glsl */ `uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vW; void main() { vUv4 = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const poolFragment = /* glsl */ `
  uniform sampler2D tDiffuse; uniform vec3 color; uniform float uTime; uniform vec2 uTouch; uniform float uTouchAge; varying vec4 vUv4; varying vec3 vW; ${noise}
  float h(vec2 p) {
    float r = length(p), a = 0.0;
    a += 0.055 * sin(r * 5.5 - uTime * 2.6) * exp(-r * 0.16);
    a += 0.16 * (fbm(vec3(p * 0.9, uTime * 0.28)) - 0.4) + 0.05 * vnoise(vec3(p * 3.6, uTime * 0.7));
    float q = length(p - uTouch); a += 0.1 * sin(q * 9.0 - uTouchAge * 8.0) * exp(-q * 0.9) * exp(-uTouchAge * 0.9) * step(q, uTouchAge * 3.0 + 0.3);
    return a;
  }
  void main() {
    vec2 p = vW.xz; float e = 0.03;
    vec2 g = vec2(h(p + vec2(e, 0.0)) - h(p - vec2(e, 0.0)), h(p + vec2(0.0, e)) - h(p - vec2(0.0, e))) / (2.0 * e);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - vW);
    vec2 uv = vUv4.xy / vUv4.w + n.xz * 0.085;
    vec3 ref = vec3(texture2D(tDiffuse, uv + n.xz * 0.006).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - n.xz * 0.006).b);
    float f = 0.16 + 0.84 * pow(1.0 - max(dot(n, v), 0.0), 3.0), r = length(p);
    vec3 deep = mix(vec3(0.0, 0.035, 0.05), vec3(0.35, 0.09, 0.02), exp(-r * 0.55)) * 0.7;
    vec3 c = deep + ref * f * color + vec3(1.0, 0.85, 0.7) * pow(max(dot(reflect(-v, n), normalize(vec3(0.3, 0.55, -0.8))), 0.0), 220.0) * 1.6;
    gl_FragColor = vec4(c, smoothstep(26.0, 9.0, r));
  }`;

// Last step: slight lens colour split, darker corners and film grain
export const finish = {
  name: 'Finish',
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSplit: { value: 1 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uSplit; varying vec2 vUv;
    void main() {
      vec2 q = vUv - 0.5; float r = dot(q, q); vec2 o = q * r * 0.02 * uSplit;
      vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
      c *= 1.0 - r * 0.95;
      float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(max(c + g * (0.006 + 0.03 * sqrt(max(c, 0.0))), 0.0), 1.0);
    }`,
};

// Before the glow: replace invalid pixels and cap very bright ones, so neither spreads
export const clean = {
  name: 'Clean',
  uniforms: { tDiffuse: { value: null } },
  vertexShader: finish.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    float ok(float x) { return x >= 0.0 && x < 1e6 ? min(x, 7.0) : 0.0; }
    void main() { vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(ok(c.r), ok(c.g), ok(c.b), 1.0); }`,
};

// Opening: points gather into the shape of the chip, then vanish as the solid parts are scanned in
export const gatherVertex = /* glsl */ `
  attribute vec4 aSeed; uniform float uForm, uTime, uSize, uScan; varying vec3 vC; varying float vA;
  void main() {
    float f = clamp(uForm * 3.3 - aSeed.w * 0.45, 0.0, 1.0); f = 1.0 - pow(1.0 - f, 3.0);
    float a = aSeed.x * 6.283 + (1.0 - f) * 5.0, q = 4.0 + aSeed.y * 9.0;
    vec3 p = mix(vec3(cos(a) * q, position.y + (aSeed.z - 0.5) * 12.0, sin(a) * q), position, f);
    p += 0.02 * sin(uTime * 3.0 + aSeed.xyz * 40.0) * f;
    vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.35 + aSeed.y * 0.5) / -mv.z;
    vA = (0.25 + 0.75 * f) * step(p.y, uScan + 0.25);
    vC = mix(vec3(0.1, 0.75, 1.0), vec3(1.0, 0.5, 0.2), step(0.62, aSeed.z)) * (0.7 + aSeed.x);
  }`;
export const gatherFragment = /* glsl */ `varying vec3 vC; varying float vA; void main() { float s = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)) * vA; if (s < 0.01) discard; gl_FragColor = vec4(vC * s, 1.0); }`;
