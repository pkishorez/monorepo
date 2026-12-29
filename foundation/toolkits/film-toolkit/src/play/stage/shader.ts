export const LAMPS = 16;
export const HALOS = 8;

export const vertexShader = /* glsl */ `
varying vec3 vAt, vLook;
varying vec2 vUv;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  vAt = p.xyz;
  vLook = transpose(inverse(mat3(modelMatrix))) * normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

export const fragmentShader = /* glsl */ `
varying vec3 vAt, vLook;
varying vec2 vUv;
uniform int uPass, uPrint, uTile, uTaps, uGlances;
uniform sampler2D uShade, uDome, uMap;
uniform mat4 uLamp, uSky[${LAMPS}];
uniform vec3 uFrom[${LAMPS}], uTint[${LAMPS}], uAcross, uToKey, uKey, uBack, uColour;
uniform vec4 uPool, uHalo[${HALOS}];
uniform vec3 uHaloColour[${HALOS}];
uniform float uReach, uRough, uGround, uGlow, uSeen, uShown, uFall, uSkyGain, uRim, uSheen, uWater, uTime, uHaze, uUnit, uSpin;
uniform sampler2D uMirror;
uniform mat4 uMirrored;
uniform vec3 uZenith, uSunColour;
uniform vec4 uSun;
const float PI = 3.14159265;
#define SOFT .17

float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }

// far things throw softer shade, so first look how far away the thing in the way is
float shade(vec3 p, vec3 n) {
  float spin = noise(gl_FragCoord.xy) * 2.4 + uSpin * 2.4;
  vec3 q = (uLamp * vec4(p + n * max(.03 * uUnit, uReach * .0036), 1.)).xyz;
  vec2 uv = q.xy * .5 + .5;
  float k = .5 * uUnit / uReach, near = .012, hits = .02, lit = 0.;
  for (int i = 0; i < 24; i++) {
    float r = sqrt((float(i) + .5) / 24.), a = float(i) * 2.399963;
    float gap = (q.z - textureLod(uShade, uv + vec2(cos(a), sin(a)) * r * .9 * k, 0.).r) / uUnit;
    float w = smoothstep(.01, .12, gap) * smoothstep(-.12, .12, gap * SOFT - r * .9 + .06) / (.15 + gap * gap);
    near += gap * w;
    hits += w;
  }
  if (hits < .0202) return 1.;
  float wide = clamp(near / hits * SOFT, .03, 1.);
  for (int i = 0; i < uTaps; i++) {
    float r = sqrt((float(i) + fract(uSpin * .618034 + .5)) / float(uTaps)), a = float(i) * 2.399963 + spin;
    float d = textureLod(uShade, uv + vec2(cos(a), sin(a)) * r * wide * k, 0.).r;
    lit += 1. - clamp(((q.z - d) / uUnit - .01 - r * wide * .3) / (.03 + wide * .1), 0., 1.);
  }
  // past the edge of the picture of shade, nothing is known: no shade there
  float inside = 1. - smoothstep(.88, .98, max(abs(q.x), abs(q.y)));
  return mix(1., lit / float(uTaps), smoothstep(.02, .07, hits) * inside);
}

// the sky is small soft lamps, each with its own picture of what it can see;
// what hides a lamp throws back a little of its own colour
vec4 sky(vec3 p, vec3 n) {
  float spin = noise(gl_FragCoord.yx + 17.) * 6.283 + uSpin * 1.7;
  vec3 sum = vec3(0.), at = p + n * max(.05 * uUnit, uReach * .0065);
  float open = 0., all = 0., wide = min(.013 * uReach, .4 * uUnit);
  for (int i = 0; i < ${LAMPS}; i++) {
    float w = dot(n, uFrom[i]);
    if (w <= .02) continue;
    vec3 q = (uSky[i] * vec4(at, 1.)).xyz;
    vec2 tile = vec2(i % 4, i / 4);
    float seen = 1. - smoothstep(.86, .97, max(abs(q.x), abs(q.y)));
    float lit = 0.;
    vec3 back = vec3(0.);
    for (int k = 0; k < uGlances; k++) {
      int j = (k * 2 + int(uSpin)) % 5;
      float a = float(j) * 2.4 + float(i) * 2.4 + spin;
      vec2 uv = clamp(q.xy + vec2(cos(a), sin(a)) * wide * (.5 + .65 * float(j)) / uReach, -.99, .99) * .5 + .5;
      vec4 d = textureLod(uDome, (tile + uv) / 4., 0.);
      float gap = (q.z - d.a) / uUnit, hid = clamp((gap - .03) / .10, 0., 1.) * (1. - smoothstep(1.5, 7., gap)) * seen;
      lit += 1. - hid;
      back += hid * d.rgb * exp(-max(0., gap) * .9);
    }
    sum += w * (uTint[i] * lit + back * .16) / float(uGlances);
    open += w * lit / float(uGlances);
    all += w;
  }
  return vec4(sum * uSkyGain, open / max(all, .001));
}

// slow, long swells with small ones on top
vec2 ripple(vec2 p, float t) {
  vec2 sum = vec2(0.);
  float tall = 1., wide = .55, a = .4;
  for (int i = 0; i < 6; i++) {
    vec2 way = vec2(cos(a), sin(a));
    sum += way * cos(dot(p, way) * wide + t * (.5 + wide * .35) + a * 7.) * tall;
    p += way.yx * .7;
    tall *= .72; wide *= 1.75; a += 2.1;
  }
  return sum;
}

vec3 water(vec3 flat_, vec3 v) {
  float away = length(cameraPosition - vAt);
  vec2 wave = ripple(vAt.xz, uTime) * .011 / (1. + away * .035);
  vec4 at = uMirrored * vec4(vAt, 1.);
  vec2 uv = at.xy / at.w + wave * vec2(.55, 1.5);
  vec3 seen = vec3(0.);
  for (int i = 0; i < 5; i++) {
    float o = (float(i) - 2.) * .0022;
    seen += texture2D(uMirror, clamp(uv + vec2(o * .4, o), .001, .999)).rgb / 5.;
  }
  float graze = pow(1. - clamp(v.y, 0., 1.), 2.2);
  return mix(flat_, seen, uWater * mix(.22, .94, graze));
}

void main() {
  if (uPass == 1) { gl_FragColor = vec4((uLamp * vec4(vAt, 1.)).z); return; }
  if (uPass == 2) { gl_FragColor = vec4(uColour, (uSky[uTile] * vec4(vAt, 1.)).z); return; }
  if (uPass == 3 && vAt.y < 0.) discard;
  vec3 n = normalize(vLook), v = normalize(cameraPosition - vAt), paint = uColour;
  float alpha = 1.;
  vec4 map = texture2D(uMap, vUv);
  if (uPrint == 1) { alpha = map.a * uSeen * uShown; if (alpha < .004) discard; }
  if (uPrint == 2) paint = linear(map.rgb);
  vec4 dome = sky(vAt, n);
  float far = length((vAt - uPool.xyz) * uAcross);
  float pool = 1. - smoothstep(uPool.w * .2, uPool.w * 1.25, far) * uFall;
  float lamp = max(0., (dot(n, uToKey) + .12) / 1.12), lit = lamp > 0. ? shade(vAt, n) : 0.;
  vec3 air = dome.rgb + vec3(.165, .16, .154) * clamp(.35 - n.y * .65, 0., 1.);
  vec3 light = uKey * lamp * lit + air;
  for (int i = 0; i < ${HALOS}; i++) {
    vec3 to = uHalo[i].xyz - vAt;
    float d = length(to);
    light += uHaloColour[i] * uHalo[i].w * max(0., dot(n, to / max(d, .001)) * .6 + .4) / (1. + d * d * .32);
  }
  vec3 c = paint * light;
  vec3 h = normalize(uToKey + v), r = reflect(-v, n);
  float nh = max(0., dot(n, h)), a2 = pow(uRough, 4.), q = nh * nh * (a2 - 1.) + 1.;
  float edge = pow(1. - max(0., dot(n, v)), 5.);
  float shine = a2 / (PI * q * q) * uSheen * 1.1 * lit * step(0., dot(n, uToKey));
  float panel = smoothstep(.15, .95, dot(r, normalize(vec3(-.35, .8, -.65)))) * dome.a;
  c += (uKey * 1.2 * (shine + panel * uSheen * (1. - uRough)) + vec3(.9, .95, 1.) * uRim * edge * dome.a) * (uPrint == 1 ? 0. : 1. - uGround);
  // below zero, glow takes away that share of the light
  c = c * pool * (1. + min(uGlow, 0.)) + paint * max(uGlow, 0.);
  if (uPrint > 0) c = mix(c, paint, .88);
  if (uGround > 0. && uWater == 0.) c = mix(c, uBack, smoothstep(uPool.w * 1.1, uPool.w * 3.2, far));
  float deep = max(0., length(cameraPosition - vAt) - length(cameraPosition - uPool.xyz));
  c = mix(uBack, c, exp(-deep * uHaze));
  c = mix(c, 1. - exp(-(c - .72) / .28) * .28, step(.72, c));
  if (uGround > 0. && uWater > 0.) c = mix(water(c, v), mix(uBack, 1. - exp(-(uBack - .72) / .28) * .28, step(.72, uBack)), smoothstep(uPool.w * 2.2, uPool.w * 7., far));
  gl_FragColor = vec4(c, alpha);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (noise(gl_FragCoord.xy) - .5) / 255.;
}`;

export const heavenVertexShader = /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
}`;

export const heavenFragmentShader = /* glsl */ `
varying vec3 vWay;
uniform int uPass;
uniform vec3 uBack, uZenith, uSunColour;
uniform vec4 uSun;
void main() {
  if (uPass == 1 || uPass == 2) discard;
  vec3 way = normalize(vWay);
  vec3 c = mix(uBack, uZenith, smoothstep(0., .62, way.y));
  float off = acos(clamp(dot(way, uSun.xyz), -1., 1.));
  if (uSun.w > 0.) {
    c = mix(c, uSunColour, .45 * exp(-off * off / (uSun.w * uSun.w * 7.)));
    c = mix(c, uSunColour, 1. - smoothstep(uSun.w * .985, uSun.w * 1.015, off));
  }
  c = mix(c, 1. - exp(-(c - .72) / .28) * .28, step(.72, c));
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
