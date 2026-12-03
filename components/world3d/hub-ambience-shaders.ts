import * as THREE from "three";
import { CENTRAL_MEADOW_SHADER_COMMON } from "@/lib/world3d/central-meadow-colour";
import { HUB_LOOK } from "@/lib/world3d/hub-look";

type CompiledShader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** What the river mirrors: a clear noon sky, a deep blue night. */
export const HUB_SKY_MIRROR = { day: new THREE.Color("#5aa8e0"), night: new THREE.Color("#1b2b55") } as const;

/**
 * Shared by every hub material that moves with the breeze, the clouds or the light of day.
 * HubAmbience updates them once a frame; until it mounts they hold a still, sunny noon.
 */
export const hubAmbienceUniforms = {
  uHubTime: { value: 0 },
  /** 1 by day, 0 at night, easing between them with the day / night switch. */
  uHubDay: { value: 1 },
  /** The sky colour the river mirrors. */
  uHubSky: { value: HUB_SKY_MIRROR.day.clone() },
};

/** Grass and flowers lean with a breeze that rolls across the meadow in waves, plus a little flutter of their own. */
const BREEZE_GLSL = `
  float hubBend = max(transformed.y, 0.0) * length(instanceMatrix[1].xyz);
  float hubWave = sin(dot(instanceMatrix[3].xz, vec2(0.13, 0.07)) - uHubTime * 1.6);
  float hubFlutter = sin(uHubTime * 4.3 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3);
  mvPosition.xz += vec2(0.85, 0.5) * hubBend * (0.06 + 0.09 * hubWave + 0.025 * hubFlutter);`;

/** three's project_vertex (these meshes are never batched), plus the breeze and the world position the fragment needs. */
function projectVertex(breeze: boolean) {
  return `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;${breeze ? BREEZE_GLSL : ""}
#endif
vHubXZ = (modelMatrix * mvPosition).xz;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;
}

/** Big soft patches of cloud shade, drifting slowly downwind; none at night. */
const CLOUD_SHADE_GLSL = `
float hubCloudShade(vec2 xz) {
  vec2 p = xz / 55.0 + uHubTime * vec2(0.010, 0.004);
  float n = 0.65 * meadowNoise(p) + 0.35 * meadowNoise(p * 2.3 + 7.1);
  return smoothstep(0.5, 0.72, n) * 0.26 * uHubDay;
}`;

/** The river reads deeper, mirrors the sky at a low angle and glints where small ripples catch the sun (the moon, faintly, at night). */
const RIVER_SHEEN_GLSL = `
float hubFacing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
outgoingLight = mix(outgoingLight * 0.8, uHubSky, pow(1.0 - hubFacing, 5.0) * 0.4);
vec2 hubRipple = vHubXZ * 0.9;
float hubSpark = meadowNoise(hubRipple + uHubTime * vec2(0.35, -0.6)) + meadowNoise(hubRipple * 1.37 - uHubTime * vec2(0.5, 0.2));
outgoingLight += vec3(1.0, 0.96, 0.86) * smoothstep(1.5, 1.82, hubSpark) * mix(0.25, 1.1, uHubDay);
#include <opaque_fragment>`;

type HubShaderTouches = { breeze?: boolean; cloudShade?: boolean; riverSheen?: boolean };

/** Adds the chosen look touches to a standard material's shader. Call last in an onBeforeCompile that has its own changes. */
export function patchHubShader(shader: CompiledShader, { breeze = false, cloudShade = false, riverSheen = false }: HubShaderTouches) {
  if (!breeze && !cloudShade && !riverSheen) return;
  Object.assign(shader.uniforms, hubAmbienceUniforms);
  shader.vertexShader = "uniform float uHubTime;\nvarying vec2 vHubXZ;\n" + shader.vertexShader.replace("#include <project_vertex>", projectVertex(breeze));
  const noise = shader.fragmentShader.includes("meadowNoise") ? "" : CENTRAL_MEADOW_SHADER_COMMON;
  const head = `uniform float uHubTime;\nuniform float uHubDay;\nuniform vec3 uHubSky;\nvarying vec2 vHubXZ;\n${noise}${cloudShade ? CLOUD_SHADE_GLSL : ""}\n`;
  let fragment = shader.fragmentShader.replace("void main() {", `${head}void main() {`);
  if (cloudShade) fragment = fragment.replace("#include <roughnessmap_fragment>", "diffuseColor.rgb *= 1.0 - hubCloudShade(vHubXZ);\n#include <roughnessmap_fragment>");
  if (riverSheen) fragment = fragment.replace("#include <opaque_fragment>", RIVER_SHEEN_GLSL);
  shader.fragmentShader = fragment;
}

/** For grass and flowers: the breeze, and the cloud shade over them so they darken with the meadow under a cloud. */
export function breezeShader(shader: CompiledShader) {
  patchHubShader(shader, { breeze: HUB_LOOK.breeze, cloudShade: HUB_LOOK.cloudShade });
}

/** For the river surface. */
export function riverSheenShader(shader: CompiledShader) {
  patchHubShader(shader, { riverSheen: HUB_LOOK.riverSheen });
}

/** Meadow plants (grass and flowers) that take the breeze and the cloud shade, while either is switched on. */
export const isMeadowPlant = (model: string) => (HUB_LOOK.breeze || HUB_LOOK.cloudShade) && (model.startsWith("grass") || model.startsWith("flower"));
