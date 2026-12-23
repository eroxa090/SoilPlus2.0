/** Shared by every material: sun, soft shadow, drifting cloud shade, haze, the light that falls through the crown. */
export const COMMON = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
#define PI 3.14159265
#define AMB vec3(0.56, 0.62, 0.74)
uniform float uTime;
uniform vec3 uSunDir, uSunCol, uKeyDir, uKeyCol;
uniform mat4 uShadowMat;
uniform vec2 uShadowPx;
uniform sampler2D uNoise, uEnv;
uniform float uReveal, uCrown, uDoor, uShadowTaps;
#ifndef NO_SHADOW
uniform sampler2DShadow uShadow;
#ifdef PROBE_SHADOW
uniform sampler2DShadow uProbeShadow; uniform mat4 uProbeShadowMat; uniform vec2 uProbeShadowPx;
#endif
#endif

float sq(float x) { return x * x; }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

/** Clouds drag their shade over the steppe; on arrival the sun comes in as one long front. */
float cloudLight(vec2 p) {
  float s = dot(p, vec2(0.86, 0.5)) + 5.0 * (textureLod(uNoise, p * 0.006, 0.0).g - 0.5);
  float front = smoothstep(-9.0, 9.0, s - mix(46.0, -140.0, uReveal));
  float n = textureLod(uNoise, p * 0.0052 + vec2(0.0021, 0.0013) * uTime, 0.0).r;
  float home = exp(-dot((p - vec2(1.0, -24.0)) * vec2(0.045, 0.034), (p - vec2(1.0, -24.0)) * vec2(0.045, 0.034)));
  return front * smoothstep(0.36, 0.56, n + home * 0.55 + 0.06);
}

#ifndef NO_SHADOW
#ifdef PROBE_SHADOW
float probeShadow(vec3 p, float spin) {
  vec3 s = (uProbeShadowMat * vec4(p, 1.0)).xyz;
  if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99)))) return 1.0;
  float sum = 0.0;
  for (float i = 0.0; i < 8.0; i++) { float a = i * 2.39996 + spin * 6.2831853, d = sqrt((i + 0.5) / 8.0) * 3.4; sum += texture(uProbeShadow, vec3(s.xy + vec2(cos(a), sin(a)) * d * uProbeShadowPx, s.z - 0.00035)); }
  return sum / 8.0;
}
#endif
float sunShadow(vec3 p, float spin) {
  vec3 s = (uShadowMat * vec4(p, 1.0)).xyz;
  if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) return 1.0;
  float sum = 0.0;
  #ifdef FEW_TAPS
  float n = 3.0;
  #else
  float n = uShadowTaps;
  #endif
  for (float i = 0.0; i < 12.0; i++) {
    if (i >= n) break;
    float a = i * 2.39996 + spin * 6.2831853, d = sqrt((i + 0.5) / n) * 3.2;
    sum += texture(uShadow, vec3(s.xy + vec2(cos(a), sin(a)) * d * uShadowPx, s.z - 0.0006));
  }
  #ifdef PROBE_SHADOW
  return sum / n * probeShadow(p, spin);
  #else
  return sum / n;
  #endif
}
#endif

/** What the sky lets through the open crown: rim, cross-bars, and the felt being pulled off it. */
float crownAt(vec2 q) {
  float r = length(q), f = 0.012;
  float open = 1.0 - smoothstep(0.62, 0.66, r);
  vec2 a = abs(q);
  float bars = 1.0;
  bars *= smoothstep(0.02, 0.02 + f, abs(a.x)) * smoothstep(0.02, 0.02 + f, abs(a.x - 0.19));
  bars *= smoothstep(0.02, 0.02 + f, abs(a.y)) * smoothstep(0.02, 0.02 + f, abs(a.y - 0.19));
  float felt = smoothstep(-0.05, 0.05, q.x + 0.06 * sin(q.y * 9.0) - mix(0.72, -0.95, uCrown));
  return open * bars * felt;
}
float crownLight(vec3 p) {
  float t = (3.02 - p.y) / uKeyDir.y;
  return t < 0.0 ? 0.0 : crownAt((p + uKeyDir * t).xz);
}

vec3 envLook(vec3 d, float rough) {
  float az = atan(d.x, -d.z), u = fract((3.7943 + az - 1.88496) / 6.2831853), v = acos(clamp(d.y, -1.0, 1.0)) / PI;
  vec3 c = textureLod(uEnv, vec2(u, min(v, 0.492)), rough * 5.0).rgb;
  return c * c * 24.0 * (d.y < 0.0 ? mix(1.0, 0.16, smoothstep(0.0, -0.12, d.y)) : 1.0);
}

vec3 hazeColor(vec3 d) {
  float s = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
  return (mix(vec3(0.62, 0.60, 0.60), vec3(2.6, 1.55, 0.80), pow(s, 2.5)) + vec3(0.30, 0.16, 0.05)) * mix(0.62, 1.0, smoothstep(0.24, 0.6, uReveal));
}
/** Dust hangs low: thick near the ground, gone a few houses up. */
vec3 haze(vec3 col, vec3 p) {
  vec3 v = p - cameraPosition; float dist = length(v); vec3 d = v / dist;
  float h = 0.075, k = h * v.y, a = 0.0046 * exp(-h * max(cameraPosition.y, 0.0)) * dist * (abs(k) > 1e-3 ? (1.0 - exp(-k)) / k : 1.0);
  return mix(hazeColor(d), col, exp(-a));
}
`;
