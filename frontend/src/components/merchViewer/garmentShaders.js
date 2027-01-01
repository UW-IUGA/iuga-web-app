/*
Purpose: The WebGL programs that place a garment's product photos on its 3D shape and light it as it turns.
*/

// Every model file stands this tall, centred on the origin.
export const MODEL_HEIGHT = 1.9;
const CAMERA_DISTANCE = 6;

export const VERTEX_SHADER = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec3 aPaint;
uniform vec3 uSlim;
uniform vec2 uTile;
uniform float uYaw, uPitch;
out vec3 vModel, vNormal, vTurned, vPaint;
vec3 turn(vec3 p) {
  float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
  return vec3(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z);
}
void main() {
  vModel = aPosition;
  vPaint = aPaint;
  vec3 p = turn(aPosition * uSlim / ${MODEL_HEIGHT.toFixed(1)});
  float w = (${CAMERA_DISTANCE.toFixed(1)} - p.z) / ${CAMERA_DISTANCE.toFixed(1)};
  gl_Position = vec4(2.0 * p.xy / uTile, -p.z / 2.0 * w, w);
  vNormal = aNormal / uSlim;
  vTurned = turn(vNormal);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
const float MODEL_TOP = ${(MODEL_HEIGHT / 2).toFixed(2)};
const float NECK_MIDDLE = -0.03;
// The back collar's edge on the shirt shapes: its height, and how far it rises toward the shoulders.
const float COLLAR_EDGE = 0.893, COLLAR_RISE = 0.030;
uniform sampler2D uFront, uBack;
uniform vec4 uFrontFit, uBackFit;
uniform vec2 uNeck;
uniform float uLift, uSheen, uKnit, uRelief, uBackBand;
uniform vec3 uHood;
in vec3 vModel, vNormal, vTurned, vPaint;
out vec4 outColor;

float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// Brushed cotton: fine ribs running down the cloth, broken up by loose fibres.
float knit(vec3 p) {
  float loose = noise(p * vec3(90.0, 45.0, 90.0));
  float rib = 0.5 + 0.5 * sin(p.x * 640.0 + 5.0 * noise(p * vec3(60.0, 25.0, 60.0)));
  return 0.12 * rib + 0.50 * noise(p * vec3(380.0, 170.0, 380.0)) + 0.38 * loose;
}
float lit(vec3 n) {
  float key = clamp((dot(n, normalize(vec3(0.0, 0.55, 0.8))) + 0.35) / 1.35, 0.0, 1.0);
  return 0.42 + 0.10 * n.y + 0.55 * key;
}
float foldLight(vec3 turned) {
  float fold = max(dot(turned, normalize(vec3(-0.6, 0.35, 0.7))) / 0.7, 0.0);
  return fold * fold;
}
// Parts of the tote no photo shows. vPaint says which part this is, then where across and along it the point sits.
const vec3 NAVY = vec3(0.012, 0.026, 0.072), CREAM = vec3(0.80, 0.72, 0.60);
float dashes(float across, float along, float width) {
  return (1.0 - smoothstep(width * 0.6, width, abs(across))) * smoothstep(0.30, 0.42, abs(fract(along) - 0.5) + 0.18);
}
vec3 canvas(int part) {
  float thread = noise(vModel * vec3(260.0, 90.0, 260.0)) * 0.5 + noise(vModel * vec3(90.0, 260.0, 90.0)) * 0.5 - 0.5;
  vec3 cream = CREAM * (1.0 + 0.22 * thread), navy = NAVY * (1.0 + 0.7 * thread);
  if (part == 1) return mix(navy, CREAM, 0.85 * dashes(abs(vPaint.y) - 0.76, vPaint.z / 0.026, 0.05));
  if (part == 2) return mix(cream, CREAM * 0.7, 0.6 * dashes(abs(vPaint.y) - 0.76, vPaint.z / 0.026, 0.05));
  if (part == 3) {
    vec3 color = mix(cream, navy, smoothstep(928.0, 931.0, vPaint.z));
    color = mix(color, CREAM, 0.8 * dashes(vPaint.z - 939.0, vPaint.y * 9.0, 2.6));
    float hem = 1.0 - smoothstep(1.0, 3.0, abs(vPaint.z - 556.0));
    float crease = 1.0 - 0.30 * (1.0 - abs(vPaint.y)) * (1.0 - smoothstep(560.0, 960.0, vPaint.z));
    return color * crease * (1.0 - 0.18 * hem) * (1.0 - 0.35 * smoothstep(0.93, 1.0, abs(vPaint.y)));
  }
  if (part == 4) return cream * mix(0.62, 0.22, clamp(vPaint.z, 0.0, 1.0));
  return cream;
}
void main() {
  float side = gl_FrontFacing ? 1.0 : -1.0;
  vec3 n = normalize(vNormal) * side, turned = normalize(vTurned) * side;
  float neck = uNeck.x > 0.0 ? length(vec2(vModel.x, vModel.y - MODEL_TOP) / uNeck) : 9.0;
  bool isBackHalf = vModel.z < NECK_MIDDLE;
  vec2 frontUv = vec2(uFrontFit.x + vModel.x * uFrontFit.z, uFrontFit.y - vModel.y * uFrontFit.w);
  vec2 backUv = vec2(uBackFit.x - vModel.x * uBackFit.z, uBackFit.y - vModel.y * uBackFit.w);
  vec3 frontPhoto = texture(uFront, frontUv).rgb, backPhoto = texture(uBack, backUv).rgb;
  // The photo smears where the cloth turns away from the camera that took it, so the sides use its average colour,
  // read from just inside the outline.
  vec3 frontSoft = textureLod(uFront, vec2(uFrontFit.x + vModel.x * 0.95 * uFrontFit.z, frontUv.y), 4.0).rgb;
  vec3 backSoft = textureLod(uBack, vec2(uBackFit.x - vModel.x * 0.95 * uBackFit.z, backUv.y), 4.0).rgb;
  int part = int(vPaint.x + 0.5);
  if (part > 0) {
    vec3 color = canvas(part);
    // Where a handle is sewn onto the bag, it fades into the real one in the photo.
    if (part == 1) color = mix(color, pow(frontPhoto, vec3(2.2)), smoothstep(0.268, 0.215, vModel.y));
    color *= clamp(lit(turned) / lit(vec3(0.0, 0.0, 1.0)), 0.4, 1.1) * mix(1.0, clamp(foldLight(turned), 0.35, 1.15), uRelief);
    outColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    return;
  }
  vec3 soft = mix(backSoft, frontSoft, smoothstep(-0.4, 0.4, n.z));
  float fleck = noise(vModel * vec3(150.0, 75.0, 150.0)) * 0.6 + noise(vModel * vec3(330.0, 160.0, 330.0)) * 0.4;
  soft *= 1.0 + (fleck - 0.5) * 0.12;
  // The photo already shows the inside of the hood, and the shape there does not match it closely enough to light.
  bool isHoodInside = uHood.x > 0.0 && (n.z > 0.0 || vModel.z > -0.05);
  float inHood = isHoodInside ? 1.0 - smoothstep(0.85, 1.1, length(vec2(vModel.x, vModel.y - uHood.z) / uHood.xy)) : 0.0;
  bool isFront = n.z > 0.0 || inHood > 0.5;
  // Only cloth facing sideways smears. Cloth tilted up, such as the hood rim, still has real photo detail.
  float facing = max(abs(n.z) / (abs(n.x) + abs(n.z) + 0.05), inHood);
  vec3 color = pow(mix(soft, isFront ? frontPhoto : backPhoto, smoothstep(0.12, 0.42, facing)), vec3(2.2));

  // Inside the collar, the photo only fits what faces the camera. The rest takes the collar's and lining's colours.
  if (uNeck.x > 0.0 && vModel.y > MODEL_TOP - 1.2 * uNeck.y && abs(vModel.x) < 1.4 * uNeck.x && dot(n.xz, vModel.xz) < 0.0) {
    vec3 lining = textureLod(uFront, vec2(uFrontFit.x - 0.4 * uNeck.x * uFrontFit.z, uFrontFit.y - (MODEL_TOP - 0.72 * uNeck.y) * uFrontFit.w), 3.0).rgb;
    vec3 collar = textureLod(uFront, vec2(uFrontFit.x, uFrontFit.y - (MODEL_TOP - 1.13 * uNeck.y) * uFrontFit.w), 2.0).rgb;
    vec3 inside = mix(lining, collar, isBackHalf ? smoothstep(MODEL_TOP - 0.095, MODEL_TOP - 0.085, vModel.y) : 1.0);
    float unseen = max(1.0 - smoothstep(0.35, 0.7, n.z), smoothstep(0.80, 0.92, neck));
    color = mix(color, 0.8 * pow(inside, vec3(2.2)), unseen);
  }

  // The back photo looks straight at the collar and loses most of its band over the top, so the band is drawn along the edge.
  if (uBackBand > 0.0 && isBackHalf && !isFront && abs(vModel.x) < 1.15 * uNeck.x) {
    vec3 band = textureLod(uFront, vec2(uFrontFit.x, uFrontFit.y - (MODEL_TOP - 1.13 * uNeck.y) * uFrontFit.w), 2.0).rgb;
    float across = vModel.x / uNeck.x;
    float below = COLLAR_EDGE + COLLAR_RISE * across * across - vModel.y;
    color = mix(color, pow(band, vec3(2.2)), 1.0 - smoothstep(uBackBand - 0.003, uBackBand + 0.003, below));
  }

  // The photo already holds its own light. Only the change caused by turning is added.
  vec3 asPhotographed = isFront ? n : vec3(-n.x, n.y, -n.z);
  color *= uLift * clamp(lit(turned) / lit(asPhotographed), 0.45, 1.1);
  // On dark cloth, anything bright is the printed logo, which has no knit or fuzz.
  float print = smoothstep(0.25, 0.6, max(color.r, max(color.g, color.b)) * step(1.01, uLift));
  // Let part of the shape's own folds show, lit from the upper left.
  // Pale cotton is matte: light spreads softly across it and it never brightens past the photo, or it reads as satin.
  float pale = smoothstep(0.1, 0.5, max(color.r, max(color.g, color.b)));
  float fold = mix(clamp(foldLight(turned), 0.3, 1.9), clamp(sqrt(foldLight(turned)), 0.55, 1.02), pale);
  color *= mix(1.0, fold, uRelief * (1.0 - inHood) * (1.0 - print));
  // Fade the knit out where it is finer than the screen can show, so it does not shimmer.
  float weave = (knit(vModel) - 0.5) * (1.0 - smoothstep(0.004, 0.012, length(fwidth(vModel))));
  float fuzz = pow(1.0 - clamp(turned.z, 0.0, 1.0), 2.4);
  color *= 1.0 + uKnit * weave * (1.0 - print);
  color += uSheen * (0.12 + fuzz) * lit(turned) * (1.0 + 1.6 * weave) * (1.0 - print) * (1.0 - 0.8 * inHood);
  if (!gl_FrontFacing) color *= 0.85;
  outColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;
