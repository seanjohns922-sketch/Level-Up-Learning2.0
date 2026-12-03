"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { canvasTexture, disposeGeometries, ghostGumBarkTexture, hash01 as noise, mergeByMaterial } from "@/components/world3d/three-build-utils";
import type { EconomyItem } from "@/lib/economy";
import type { CentralWorldQuality } from "@/lib/world3d/central-world-config";
import { CENTRAL_MEADOW_MAP_FRAGMENT, CENTRAL_MEADOW_SHADER_COMMON } from "@/lib/world3d/central-meadow-colour";
import { CENTRAL_WORLD_GRID, CENTRAL_WORLD_HOME_ITEM, CENTRAL_WORLD_HOME_KEY, parseGridSize, type CentralWorldGroundTile, type CentralWorldPlacement } from "@/lib/world3d/central-world-layout";
import {
  HUB_V2_BRIDGES, HUB_V2_DECOR, HUB_V2_GUMS, HUB_V2_PADS, HUB_V2_PLAY_RADIUS, HUB_V2_RIVER_START_Z, HUB_V2_ROCKS, HUB_V2_TERRAIN_SIZE, HUB_V2_WATER_Y,
  distanceFromBuildGrid, hubBridgeDeckY, hubModelUrl, hubPathDistance, hubRiverDistance, hubRiverX, hubTerrainHeight, hubWaterDepth, smoothstep,
  type HubBridge, type HubScenery,
} from "@/lib/world3d/central-world-v2";
import { HUB_LOOK } from "@/lib/world3d/hub-look";
import { breezeShader, isMeadowPlant, patchHubShader, riverSheenShader } from "./hub-ambience-shaders";
import { WATER_HOLE_FRAGMENT, WATER_HOLE_VERTEX, waterHoleUniforms } from "./waterHoles";

// ---------- terrain ----------
// The meadow uses the same textured grass shader as today's hub; paths, sand,
// riverbed and the far hills blend in through a per-vertex "feature" colour.
function HubTerrain({ quality }: { quality: CentralWorldQuality }) {
  const source = useTexture("/images/central-world-grass-tile.png");
  const texture = useMemo(() => {
    const t = source.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(HUB_V2_TERRAIN_SIZE / 13.5, HUB_V2_TERRAIN_SIZE / 13.5);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }, [source]);
  const geometry = useMemo(() => {
    const segments = quality === "low" ? 160 : 256;
    const g = new THREE.PlaneGeometry(HUB_V2_TERRAIN_SIZE, HUB_V2_TERRAIN_SIZE, segments, segments);
    g.rotateX(-Math.PI / 2);
    const position = g.attributes.position;
    const colours = new Float32Array(position.count * 3), feature = new Float32Array(position.count);
    const c = new THREE.Color();
    const path = new THREE.Color("#c4a06a"), sand = new THREE.Color("#d6c28c"), bed = new THREE.Color("#71806a"), hills = new THREE.Color("#5f8a3c");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      position.setY(i, hubTerrainHeight(x, z));
      let w = 0;
      const pathW = 1 - smoothstep(1.6, 2.8, hubPathDistance(x, z));
      const rd = hubRiverDistance(x, z);
      const sandW = rd < Infinity ? 1 - smoothstep(10, 15, rd) : 0, bedW = rd < Infinity ? 1 - smoothstep(5, 8, rd) : 0;
      const hillW = smoothstep(206, 250, Math.hypot(x, z)) * 0.7;
      c.copy(hills); w = hillW;
      if (sandW > 0) { c.lerp(sand, sandW / Math.max(w + sandW, 1e-3)); w = Math.max(w, sandW); }
      if (bedW > 0) { c.lerp(bed, bedW); w = Math.max(w, bedW); }
      if (pathW > 0) { c.lerp(path, pathW); w = Math.max(w, pathW); }
      colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b; feature[i] = w;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    g.setAttribute("feature", new THREE.BufferAttribute(feature, 1));
    g.computeVertexNormals();
    return g;
  }, [quality]);
  useEffect(() => () => { geometry.dispose(); texture.dispose(); }, [geometry, texture]);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={texture} vertexColors color="#edfacb" roughness={1} metalness={0} onBeforeCompile={(shader) => {
        // Dug-out water (painted ponds, Swimming Lakes) cuts holes in the grass so swimmers show through.
        Object.assign(shader.uniforms, waterHoleUniforms);
        shader.vertexShader = "attribute float feature;\nvarying float vFeature;\n" + WATER_HOLE_VERTEX.head + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFeature = feature;\n" + WATER_HOLE_VERTEX.body);
        shader.fragmentShader = "varying float vFeature;\n" + WATER_HOLE_FRAGMENT.head + shader.fragmentShader
          .replace("void main() {", "void main() {\n" + WATER_HOLE_FRAGMENT.body)
          .replace("#include <common>", "#include <common>\n" + CENTRAL_MEADOW_SHADER_COMMON)
          .replace("#include <map_fragment>", CENTRAL_MEADOW_MAP_FRAGMENT)
          .replace("#include <color_fragment>", "#if defined( USE_COLOR )\n  diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * (0.85 + 0.15 * meadowLight), vFeature);\n#endif");
        patchHubShader(shader, { cloudShade: HUB_LOOK.cloudShade });
      }} />
    </mesh>
  );
}

// ---------- river, waterfall and lily pads ----------
function HubRiver({ animate }: { animate: boolean }) {
  const ripple = useMemo(() => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#3aa9d6"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,.32)"; g.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = noise(i) * w, y = noise(i + 4) * h, l = 10 + noise(i + 8) * 24; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
  }, { repeat: [6, 60] }), []);
  const fall = useMemo(() => canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = "#c4ecfb"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + noise(i) * 0.6})`; g.fillRect(noise(i + 1) * w, 0, 1 + noise(i + 2) * 3, h); }
  }, { repeat: [2, 1] }), []);
  useEffect(() => () => { ripple.dispose(); fall.dispose(); }, [ripple, fall]);
  const waterMaterial = useRef<THREE.MeshStandardMaterial>(null), fallMaterial = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.elapsedTime;
    waterMaterial.current?.map?.offset.set(t * 0.002, -t * 0.02);
    if (fallMaterial.current?.map) fallMaterial.current.map.offset.y = t * 0.8;
  });
  const fallX = hubRiverX(HUB_V2_RIVER_START_Z);
  const fallTop = hubTerrainHeight(fallX, HUB_V2_RIVER_START_Z - 12);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[122, HUB_V2_WATER_Y, 20]} receiveShadow>
        <planeGeometry args={[70, 372]} />
        <meshStandardMaterial ref={waterMaterial} map={ripple} transparent opacity={0.9} roughness={0.12} metalness={0.05} onBeforeCompile={riverSheenShader} />
      </mesh>
      <HubFallsCliff />
      <mesh position={[fallX, (fallTop + 1 + HUB_V2_WATER_Y) / 2, HUB_V2_RIVER_START_Z - 3.2]} rotation={[-0.08, 0, 0]}>
        <planeGeometry args={[9, fallTop + 1 - HUB_V2_WATER_Y]} />
        <meshStandardMaterial ref={fallMaterial} map={fall} transparent opacity={0.94} emissive="#5fb8e0" emissiveIntensity={0.22} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[fallX, HUB_V2_WATER_Y + 0.04, HUB_V2_RIVER_START_Z + 3]}>
        <circleGeometry args={[6, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

// A rocky cliff so the waterfall pours out of stone, not out of a grassy hill.
function HubFallsCliff() {
  const built = useMemo(() => {
    const fallX = hubRiverX(HUB_V2_RIVER_START_Z), z0 = HUB_V2_RIVER_START_Z;
    const top = hubTerrainHeight(fallX, z0 - 12);
    const light = new THREE.MeshStandardMaterial({ color: "#9a958a", roughness: 0.9, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: "#7d7a70", roughness: 0.92, flatShading: true });
    const g = new THREE.Group();
    let i = 0;
    const rock = (x: number, y: number, z: number, r: number) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), i++ % 3 ? light : dark);
      m.position.set(x, y, z); m.rotation.set(noise(i) * 3, noise(i + 1) * 3, noise(i + 2) * 3); m.scale.set(1, 0.85 + noise(i + 3) * 0.4, 0.9);
      g.add(m);
    };
    for (let y = HUB_V2_WATER_Y + 1; y < top + 1; y += 3.2) {
      for (const dx of [-9.5, -6.8, 6.8, 9.5]) rock(fallX + dx + (noise(i) - 0.5), y, z0 - 2 + (noise(i + 7) - 0.5) * 2, 2.6 + noise(i + 4) * 1.4);
      for (const dx of [-4, 0, 4]) rock(fallX + dx, y, z0 - 6.5, 3 + noise(i + 5));
    }
    for (const dx of [-8, -5, 5, 8]) rock(fallX + dx, top + 0.6, z0 - 3, 2.2 + noise(i + 6));
    for (const dx of [-7, -3.5, 3.5, 7]) rock(fallX + dx, HUB_V2_WATER_Y + 0.3, z0 + 5 + noise(i) * 2, 1.2 + noise(i + 8) * 0.8);
    const merged = mergeByMaterial(g);
    return { merged, materials: [light, dark], top };
  }, []);
  useEffect(() => () => { disposeGeometries(built.merged); built.materials.forEach((m) => m.dispose()); }, [built]);
  return <primitive object={built.merged} />;
}

// ---------- arched timber bridges ----------
function buildBridge(bridge: HubBridge, materials: Record<"plankA" | "plankB" | "beam" | "stone" | "glow", THREE.Material>) {
  const group = new THREE.Group();
  const length = bridge.x1 - bridge.x0, half = bridge.width / 2;
  const curve = (dz: number, dy: number) => new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
    const x = bridge.x0 + (length * i) / 12;
    return new THREE.Vector3(x, hubBridgeDeckY(bridge, x) + dy, bridge.z + dz);
  }));
  const planks = Math.round(length / 0.55);
  for (let i = 0; i < planks; i++) {
    const x = bridge.x0 + ((i + 0.5) * length) / planks;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(length / planks - 0.05, 0.18, bridge.width), i % 2 ? materials.plankA : materials.plankB);
    plank.position.set(x, hubBridgeDeckY(bridge, x) - 0.09, bridge.z);
    plank.rotation.z = Math.atan2(hubBridgeDeckY(bridge, x + 0.2) - hubBridgeDeckY(bridge, x - 0.2), 0.4);
    group.add(plank);
  }
  for (const side of [-1, 1]) {
    const dz = side * (half + 0.1);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve(side * (half - 0.4), -0.32), 40, 0.18, 8, false), materials.beam));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve(dz, 1.05), 40, 0.09, 8, false), materials.beam));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve(dz, 0.55), 40, 0.05, 6, false), materials.beam));
    for (let i = 0; i <= 8; i++) {
      const x = bridge.x0 + (length * i) / 8, y = hubBridgeDeckY(bridge, x), end = i === 0 || i === 8;
      const post = new THREE.Mesh(new THREE.BoxGeometry(end ? 0.36 : 0.22, end ? 1.6 : 1.2, end ? 0.36 : 0.22), materials.beam);
      post.position.set(x, y + (end ? 0.7 : 0.5), bridge.z + dz);
      group.add(post);
      if (end) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.48), materials.beam); cap.position.set(x, y + 1.55, bridge.z + dz); group.add(cap);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), materials.glow); lamp.position.set(x, y + 1.8, bridge.z + dz); group.add(lamp);
        const hood = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.22, 8), materials.beam); hood.position.set(x, y + 2.04, bridge.z + dz); group.add(hood);
      }
    }
  }
  for (const [x, side] of [[bridge.x0, -1], [bridge.x1, 1]] as const) {
    const footing = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, bridge.width + 1.2), materials.stone);
    footing.position.set(x + side * 0.6, bridge.y - 0.9, bridge.z);
    group.add(footing);
  }
  return mergeByMaterial(group);
}

function HubBridges() {
  const built = useMemo(() => {
    const materials = {
      plankA: new THREE.MeshStandardMaterial({ color: "#c08a55", roughness: 0.75 }),
      plankB: new THREE.MeshStandardMaterial({ color: "#a9733f", roughness: 0.75 }),
      beam: new THREE.MeshStandardMaterial({ color: "#6e4122", roughness: 0.8 }),
      stone: new THREE.MeshStandardMaterial({ color: "#b8b2a6", roughness: 0.9 }),
      glow: new THREE.MeshStandardMaterial({ color: "#fff0c0", emissive: "#ffb347", emissiveIntensity: 1.3 }),
    };
    const root = new THREE.Group();
    HUB_V2_BRIDGES.forEach((bridge) => root.add(buildBridge(bridge, materials)));
    return { root, materials };
  }, []);
  useEffect(() => () => { disposeGeometries(built.root); Object.values(built.materials).forEach((m) => m.dispose()); }, [built]);
  return <primitive object={built.root} />;
}

// ---------- ghost gums (our own Aussie trees, instanced) ----------
const GUM_LEAVES = ["#7c9a52", "#8aa95e", "#6c8a47"];
function HubGhostGums({ gums }: { gums: HubScenery[] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null), branchRef = useRef<THREE.InstancedMesh>(null), canopyRef = useRef<THREE.InstancedMesh>(null);
  const assets = useMemo(() => {
    const bark = ghostGumBarkTexture([2, 1]);
    const trunk = new THREE.CylinderGeometry(0.3, 0.55, 8, 10); trunk.translate(0, 4, 0);
    const branch = new THREE.CylinderGeometry(0.13, 0.25, 3.4, 8); branch.translate(0, 1.7, 0);
    return { bark: new THREE.MeshStandardMaterial({ map: bark, roughness: 0.75 }), leaf: new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.75 }), trunk, branch, blob: new THREE.IcosahedronGeometry(1, 1), barkTexture: bark };
  }, []);
  useEffect(() => () => { assets.trunk.dispose(); assets.branch.dispose(); assets.blob.dispose(); assets.bark.dispose(); assets.leaf.dispose(); assets.barkTexture.dispose(); }, [assets]);
  useLayoutEffect(() => {
    const trunk = trunkRef.current, branch = branchRef.current, canopy = canopyRef.current;
    if (!trunk || !branch || !canopy) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), colour = new THREE.Color();
    gums.forEach((t, i) => {
      const s = t.s * 1.6;
      q.setFromEuler(e.set(0, t.ry, 0));
      trunk.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(s, s, s)));
      [-1, 1].forEach((side, j) => {
        q.setFromEuler(e.set(0, t.ry, side * 0.75));
        branch.setMatrixAt(i * 2 + j, m.compose(new THREE.Vector3(t.x, t.y + 5.2 * s, t.z), q, new THREE.Vector3(s, s, s)));
      });
      const cos = Math.cos(t.ry), sin = Math.sin(t.ry);
      ([[0, 8.9, 0, 2.4], [-2.5, 7.6, 0.3, 1.8], [2.5, 7.6, -0.3, 1.9], [-0.8, 9.4, -1.5, 1.7], [1, 9.2, 1.4, 1.7]] as const).forEach(([dx, dy, dz, r], j) => {
        canopy.setMatrixAt(i * 5 + j, m.compose(new THREE.Vector3(t.x + (dx * cos + dz * sin) * s, t.y + dy * s, t.z + (-dx * sin + dz * cos) * s), q.identity(), new THREE.Vector3(r * s * 1.1, r * s * 0.8, r * s)));
        canopy.setColorAt(i * 5 + j, colour.set(GUM_LEAVES[(i + j) % 3]));
      });
    });
    [trunk, branch, canopy].forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); });
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  }, [gums]);
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[assets.trunk, assets.bark, gums.length]} castShadow receiveShadow />
      <instancedMesh ref={branchRef} args={[assets.branch, assets.bark, gums.length * 2]} castShadow receiveShadow />
      <instancedMesh ref={canopyRef} args={[assets.blob, assets.leaf, gums.length * 5]} castShadow receiveShadow />
    </group>
  );
}

// ---------- nature models (Kenney Nature Kit, CC0): loaded once, drawn as instances ----------
/** One mesh of a model, placed by `matrix` within the model (already centred, standing on y = 0). */
type ModelPart = { geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4 };
function useModelParts(key: string) {
  const { scene } = useGLTF(hubModelUrl(key));
  const model = useMemo(() => {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const offset = new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    const plant = isMeadowPlant(key);
    const parts: ModelPart[] = [];
    const owned: Array<THREE.BufferGeometry | THREE.Material> = [];
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      let material = mesh.material as THREE.Material;
      let geometry = mesh.geometry;
      const matrix = offset.clone().multiply(mesh.matrixWorld);
      if ((key.startsWith("grass") || plant) && material instanceof THREE.MeshStandardMaterial) {
        const own = material.clone();
        // Kenney's grass is blue-teal; match it to the meadow.
        if (key.startsWith("grass")) own.color.set("#6da13f");
        if (plant) own.onBeforeCompile = breezeShader;
        material = own;
        owned.push(own);
      }
      // A plant's parts share one frame (height above its base), so stems and petals bend together in the breeze.
      if (plant) {
        geometry = geometry.clone().applyMatrix4(matrix);
        matrix.identity();
        owned.push(geometry);
      }
      parts.push({ geometry, material, matrix });
    });
    return { parts, norm: 1 / Math.max(size.x, size.y, size.z), owned };
  }, [scene, key]);
  useEffect(() => () => model.owned.forEach((resource) => resource.dispose()), [model]);
  return model;
}

/**
 * The same list back while its contents are unchanged, so a model keeps its instances when
 * something unrelated changes (placing a build only rebuilds the models it actually covers).
 */
function useSameItems(items: HubScenery[]) {
  const [kept, setKept] = useState(items);
  if (items !== kept && (items.length !== kept.length || items.some((item, i) => item !== kept[i]))) {
    setKept(items);
    return items;
  }
  return kept;
}

function ModelInstances({ model, items: incoming, cast = true, chunk = 0, drawDistance = Infinity }: { model: string; items: HubScenery[]; cast?: boolean; chunk?: number; drawDistance?: number }) {
  const { parts, norm } = useModelParts(model);
  const items = useSameItems(incoming);
  const group = useMemo(() => {
    const root = new THREE.Group();
    const meshes: THREE.InstancedMesh[] = [];
    const buckets = new Map<string, HubScenery[]>();
    for (const item of items) {
      const key = chunk ? `${Math.floor(item.x / chunk)}:${Math.floor(item.z / chunk)}` : "all";
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(item);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    buckets.forEach((list) => {
        parts.forEach((part) => {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach((item, i) => {
          q.setFromAxisAngle(up, item.ry);
          mesh.setMatrixAt(i, m.compose(p.set(item.x, item.y, item.z), q, s.setScalar(item.s * norm)).multiply(part.matrix));
        });
        mesh.castShadow = cast; mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        root.add(mesh);
        meshes.push(mesh);
      });
    });
    return { root, meshes };
  }, [items, parts, norm, chunk, cast]);
  useEffect(() => () => group.meshes.forEach((mesh) => mesh.dispose()), [group]);
  const root = useRef<THREE.Group>(null);
  // Small plants draw only when part of their patch is within reach of the camera.
  useFrame(({ camera }) => {
    if (!Number.isFinite(drawDistance) || !root.current) return;
    for (const child of root.current.children) {
      const sphere = (child as THREE.InstancedMesh).boundingSphere;
      if (sphere) child.visible = Math.hypot(sphere.center.x - camera.position.x, sphere.center.z - camera.position.z) - sphere.radius < drawDistance;
    }
  });
  return <primitive ref={root} object={group.root} />;
}

// ---------- campsite and lookout ----------
function HubLookout() {
  const pad = HUB_V2_PADS.find((p) => p.key === "lookout")!;
  const built = useMemo(() => {
    const wood = new THREE.MeshStandardMaterial({ color: "#8a5530", roughness: 0.8 }), deck = new THREE.MeshStandardMaterial({ color: "#b98552", roughness: 0.8 }), flag = new THREE.MeshStandardMaterial({ color: "#f5c04a", side: THREE.DoubleSide });
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.3, 24), deck); floor.position.y = 0.15; g.add(floor);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1, 0.14), wood); post.position.set(Math.cos(a) * 3.95, 0.8, Math.sin(a) * 3.95); g.add(post); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.06, 6, 40), wood); rail.rotation.x = Math.PI / 2; rail.position.y = 1.3; g.add(rail);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 6), wood); pole.position.y = 2.2; g.add(pole);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), flag); banner.position.set(0.7, 3.9, 0); g.add(banner);
    const merged = mergeByMaterial(g);
    merged.position.set(pad.x, pad.y, pad.z);
    return { merged, materials: [wood, deck, flag] };
  }, [pad]);
  useEffect(() => () => { disposeGeometries(built.merged); built.materials.forEach((m) => m.dispose()); }, [built]);
  return <primitive object={built.merged} />;
}

// ---------- decoration that clears under student builds ----------
function occupiedCells(placements: CentralWorldPlacement[], groundTiles: CentralWorldGroundTile[], itemsById: Map<string, EconomyItem>) {
  const cells = new Set(groundTiles.map((tile) => `${tile.gridX}:${tile.gridZ}`));
  for (const placement of placements) {
    const item = placement.itemId === CENTRAL_WORLD_HOME_KEY ? CENTRAL_WORLD_HOME_ITEM : itemsById.get(placement.itemId);
    if (!item) continue;
    const [w0, d0] = parseGridSize(item);
    const [w, d] = placement.rotation === 90 || placement.rotation === 270 ? [d0, w0] : [w0, d0];
    const startX = placement.gridX - Math.floor(w / 2), startZ = placement.gridZ - Math.floor(d / 2);
    for (let x = startX - 1; x <= startX + w; x++) for (let z = startZ - 1; z <= startZ + d; z++) cells.add(`${x}:${z}`);
  }
  return cells;
}

const HUB_CAMP = HUB_V2_PADS.find((p) => p.key === "camp")!;
const CAMP_FIRE: HubScenery[] = [{ x: HUB_CAMP.x, z: HUB_CAMP.z, y: HUB_CAMP.y, s: 1.4, ry: 0 }];
const CAMP_TENTS: HubScenery[] = [{ x: HUB_CAMP.x - 5, z: HUB_CAMP.z - 4, y: HUB_CAMP.y, s: 3.6, ry: 0.6 }, { x: HUB_CAMP.x + 4.5, z: HUB_CAMP.z - 4.5, y: HUB_CAMP.y, s: 3.6, ry: -0.5 }];
const CAMP_LOGS: HubScenery[] = [{ x: HUB_CAMP.x - 0.6, z: HUB_CAMP.z + 3, y: HUB_CAMP.y, s: 2.4, ry: 0 }, { x: HUB_CAMP.x + 3, z: HUB_CAMP.z + 1.2, y: HUB_CAMP.y, s: 2.4, ry: 1.4 }];

export function CentralWorldV2Scenery({ quality, animate, placements, groundTiles, itemsById }: { quality: CentralWorldQuality; animate: boolean; placements: CentralWorldPlacement[]; groundTiles: CentralWorldGroundTile[]; itemsById: Map<string, EconomyItem> }) {
  const decorByModel = useMemo(() => {
    const occupied = occupiedCells(placements, groundTiles, itemsById);
    const keep = quality === "low" ? 0.45 : quality === "medium" ? 0.75 : 1;
    const map = new Map<string, HubScenery[]>();
    HUB_V2_DECOR.forEach((d, i) => {
      if (keep < 1 && noise(i + 0.5) > keep) return;
      if (distanceFromBuildGrid(d.x, d.z) === 0 && occupied.has(`${Math.round(d.x / CENTRAL_WORLD_GRID.cellSize)}:${Math.round(d.z / CENTRAL_WORLD_GRID.cellSize)}`)) return;
      if (!map.has(d.model)) map.set(d.model, []);
      map.get(d.model)!.push(d);
    });
    return map;
  }, [placements, groundTiles, itemsById, quality]);
  const rocksByModel = useMemo(() => {
    const map = new Map<string, HubScenery[]>();
    HUB_V2_ROCKS.forEach((r) => { if (!map.has(r.model)) map.set(r.model, []); map.get(r.model)!.push(r); });
    return map;
  }, []);
  const lilies = useMemo(() => {
    const out: HubScenery[] = [];
    for (let z = HUB_V2_RIVER_START_Z + 10, i = 0; z < HUB_V2_PLAY_RADIUS; z += 7, i++) {
      if (noise(i * 3.1) > 0.5 || HUB_V2_BRIDGES.some((b) => Math.abs(b.z - z) < 5)) continue;
      out.push({ x: hubRiverX(z) + (noise(i * 5.7) - 0.5) * 6, z, y: HUB_V2_WATER_Y + 0.03, s: 0.9 + noise(i) * 0.5, ry: noise(i * 9.3) * 6.28 });
    }
    return out;
  }, []);
  const drawDistance = quality === "low" ? 70 : quality === "medium" ? 105 : 140;
  return (
    <group>
      <Suspense fallback={<mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[HUB_V2_TERRAIN_SIZE, HUB_V2_TERRAIN_SIZE]} /><meshStandardMaterial color="#6f9a42" roughness={1} /></mesh>}>
        <HubTerrain quality={quality} />
      </Suspense>
      <HubRiver animate={animate} />
      <HubBridges />
      <HubGhostGums gums={HUB_V2_GUMS} />
      <HubLookout />
      <Suspense fallback={null}>
        {[...rocksByModel].map(([model, items]) => <ModelInstances key={model} model={model} items={items} />)}
        {[...decorByModel].map(([model, items]) => <ModelInstances key={model} model={model} items={items} chunk={100} drawDistance={drawDistance} cast={quality === "high" && (model.startsWith("plant") || model.startsWith("log"))} />)}
        <ModelInstances model="lily_large" items={lilies} cast={false} />
        <ModelInstances model="campfire_stones" items={CAMP_FIRE} />
        <ModelInstances model="tent_detailedOpen" items={CAMP_TENTS} />
        <ModelInstances model="log_large" items={CAMP_LOGS} />
      </Suspense>
    </group>
  );
}

// ---------- ripples where an explorer wades ----------
const RIPPLE_COUNT = 6;
const RIPPLE_LIFE = 1.3;

/** Rings spread out on the water around an explorer's legs while they wade. */
export function HubWadingRipples({ positionRef }: { positionRef: React.RefObject<{ x: number; z: number }> }) {
  const rings = useRef<Array<THREE.Mesh | null>>([]);
  const state = useRef({ born: new Array<number>(RIPPLE_COUNT).fill(-Infinity), next: 0, spawnAt: 0, last: { x: NaN, z: NaN } });
  const geometry = useMemo(() => new THREE.RingGeometry(0.42, 0.55, 32), []);
  const materials = useMemo(() => Array.from({ length: RIPPLE_COUNT }, () => new THREE.MeshBasicMaterial({ color: "#eaf8ff", transparent: true, opacity: 0, depthWrite: false })), []);
  useEffect(() => () => { geometry.dispose(); materials.forEach((m) => m.dispose()); }, [geometry, materials]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = state.current;
    const { x, z } = positionRef.current;
    const moved = Math.hypot(x - s.last.x, z - s.last.z);
    s.last = { x, z };
    // A ring every so often while standing in the water, faster while moving.
    if (hubWaterDepth(x, z) > 0.05 && t >= s.spawnAt) {
      const ring = rings.current[s.next];
      if (ring) { ring.position.set(x, HUB_V2_WATER_Y + 0.03, z); s.born[s.next] = t; }
      s.next = (s.next + 1) % RIPPLE_COUNT;
      s.spawnAt = t + (moved > 0.01 ? 0.22 : 0.7);
    }
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      const age = (t - s.born[i]) / RIPPLE_LIFE;
      ring.visible = age >= 0 && age < 1;
      if (!ring.visible) return;
      ring.scale.setScalar(1 + age * 3.2);
      materials[i].opacity = 0.65 * (1 - age);
    });
  });
  return (
    <group>
      {materials.map((material, i) => (
        <mesh key={i} ref={(mesh) => { rings.current[i] = mesh; }} geometry={geometry} material={material} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3} />
      ))}
    </group>
  );
}
