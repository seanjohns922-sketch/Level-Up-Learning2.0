"use client";
import { REALM_BUILDING_KEYS } from "@/lib/world3d/realm-building-collections";
import { RealmBuildingModel } from "./RealmBuildingModels";
import { isTrainAsset } from "@/lib/world3d/train-catalogue";
import { TrainUnit } from "./TrainModels";

import { RailTrack, StarterTrain, ParkedTrain, WorldRailway } from "./Railway";
import { RAIL_KEYS, trainTrackSupport } from "@/lib/world3d/railway";
import { CENTRAL_MEADOW_MAP_FRAGMENT, CENTRAL_MEADOW_SHADER_COMMON } from "@/lib/world3d/central-meadow-colour";

import { Edges, Html, RoundedBox, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  CENTRAL_WORLD_CONFIG,
  type CentralWorldQuality,
} from "@/lib/world3d/central-world-config";
import type { EconomyItem } from "@/lib/economy";
import { LandmarkDetails, Tree, DetailedScenery, DETAILED_SCENERY_KEYS, DetailedReward, DETAILED_REWARD_KEYS, SceneryFinish } from "@/components/world3d/DetailedScenery";
import { CollectionScenery, COLLECTION_SCENERY_KEYS } from "./CollectionScenery";
import { VillageBuilding } from "./VillageBuildings";
import { isVillageBuilding, type VillageStyle } from "@/lib/world3d/village-buildings";
import { premiumHomeStyle } from "@/lib/world3d/premium-homes";
import { HubNightContext, NightLit } from "@/components/world3d/HubNight";
import { lakeOval, placedLakes, type WaterOval } from "@/lib/world3d/swimming";
import { PlacedPremiumHome, PlacementIdContext, TowerShieldAtTower } from "@/components/world3d/premium-homes/PremiumHomeContext";
import { PlacedSkatePiece } from "@/components/world3d/premium-items/SkatePieces";
import { PlacedCarport, RoadNetwork } from "@/components/world3d/premium-items/RoadsAndCars";
import { CARPORT_ASSET_KEY } from "@/lib/world3d/cars";
import { PlacedRacePiece, RaceTrackTiles } from "@/components/world3d/premium-items/RacePieces";
import { RACE_PIECE_KEYS } from "@/lib/world3d/race-kit";
import { SKATE_PIECE_KEYS } from "@/lib/world3d/skate-kit";
import { CollectionReward, COLLECTION_REWARD_KEYS } from "./CollectionRewards";
import { FortressScenery, FORTRESS_SCENERY_KEYS } from "@/components/world3d/FortressScenery";
import { WildlifeScenery, WILDLIFE_KEYS, AustralianHabitat } from "@/components/world3d/WildlifeScenery";
import { AustralianPlace, AUSTRALIAN_PLACE_KEYS } from "@/components/world3d/AustralianPlaces";
import { DrawbridgeChains, ReferenceProp, REFERENCE_PROP_KEYS } from "@/components/world3d/ReferenceProps";
import { SizedWorldModel } from "@/components/world3d/SizedWorldModel";
import { getItemPresentation } from "@/lib/world3d/world-item-presentation";
import { ConnectedBoundary } from "./ConnectedBoundary";
import { CONNECTED_BOUNDARY_KEYS } from "@/lib/world3d/world-connections";
import { WorldWater } from "./WorldWater";
import { OrganicPaths } from "@/components/world3d/OrganicPaths";
import { ExplorerLodge } from "@/components/world3d/ExplorerLodge";
import { CentralWorldV2Scenery } from "@/components/world3d/CentralWorldV2Scenery";
import { KEEP_LIVE, MergeStatic } from "@/components/world3d/MergeStatic";
import { BakeWhenStill } from "@/components/world3d/BakeWhenStill";
import { ExplorerTreehouse } from "@/components/world3d/ExplorerTreehouse";
import { CameraObstacleBox } from "@/components/world3d/CameraObstacle";
import { HUB_V2_HOME_CARPORT, HUB_V2_TREEHOUSE_ANCHORS } from "@/lib/world3d/central-world-v2";
import { CentralValleyPanorama } from "./CentralValleyPanorama";
import { CentralMeadowRim } from "./CentralMeadowRim";
import {
  CENTRAL_WORLD_GRID,
  CENTRAL_WORLD_HOME_KEY,
  DEFAULT_HOME_PLACEMENT,
  gridToWorld,
  placementGroundCells,
  placementCentre,
  type CentralWorldGroundTile,
  type CentralWorldGroundType,
  type CentralWorldPlacement,
} from "@/lib/world3d/central-world-layout";

// ---------------------------------------------------------------------------
// Aussie marquee models. Authored around a ~4.6-unit base span so the shared
// footprint scale (worldObjectScale) sizes them true-to-scale in the world.
// ---------------------------------------------------------------------------

const GUM = { trunk: "#d8ceba", trunkDark: "#c2b79f", green0: "#5c7a4b", green1: "#799a5f", green2: "#6f8a60", green3: "#9cbc7e" } as const;

function GumTree({ height = 3.6, canopy = 1.0 }: { height?: number; canopy?: number }) {
  return <group scale={[canopy,height/2.9,canopy]}><Tree variant="gum_tree" tint={GUM.green1}/></group>;
}

function Koala() {
  return (
    <group>
      <mesh position={[0, 0, 0]} castShadow><sphereGeometry args={[0.42, 16, 12]} /><meshStandardMaterial color="#98a1ab" roughness={0.82} /></mesh>
      <mesh position={[0, 0.16, 0.12]} scale={[0.7, 0.6, 0.5]}><sphereGeometry args={[0.4, 14, 10]} /><meshStandardMaterial color="#b7bec7" roughness={0.82} /></mesh>
      <mesh position={[0, 0.5, 0.04]} castShadow><sphereGeometry args={[0.33, 16, 12]} /><meshStandardMaterial color="#a6afb9" roughness={0.82} /></mesh>
      {([-0.28, 0.28] as const).map((dx) => <mesh key={dx} position={[dx, 0.74, 0]} castShadow><sphereGeometry args={[0.18, 12, 10]} /><meshStandardMaterial color="#b0b8c2" roughness={0.85} /></mesh>)}
      <mesh position={[0, 0.5, 0.32]}><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial color="#2f343c" roughness={0.5} /></mesh>
      {([-0.13, 0.13] as const).map((dx) => <mesh key={dx} position={[dx, 0.62, 0.28]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#23272e" /></mesh>)}
    </group>
  );
}

function KoalaGumTrees() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} receiveShadow><cylinderGeometry args={[2.35, 2.5, 0.32, 36]} /><meshStandardMaterial color="#8fae5c" roughness={0.95} /></mesh>
      <group position={[-1.1, 0.32, -0.7]} scale={0.9}><GumTree height={3.4} canopy={0.95} /></group>
      <group position={[0.9, 0.32, 0.7]} scale={1.08}><GumTree height={3.9} canopy={1.15} /></group>
      <group position={[0.9, 1.95, 1.02]}><Koala /></group>
    </group>
  );
}

function Roo({ s = 1 }: { s?: number }) {
  const hide = "#c0824a", hideDark = "#b07b41";
  return (
    <group scale={s}>
      <mesh position={[-0.62, 0.32, 0]} rotation={[0, 0, 0.6]} castShadow><cylinderGeometry args={[0.08, 0.17, 1.15, 8]} /><meshStandardMaterial color={hideDark} roughness={0.85} /></mesh>
      {([0.12, -0.12] as const).map((dz) => <mesh key={dz} position={[-0.08, 0.16, dz]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.52, 0.15, 0.18]} /><meshStandardMaterial color={hideDark} roughness={0.85} /></mesh>)}
      <mesh position={[0.05, 0.72, 0]} scale={[0.8, 1.05, 0.7]} castShadow><sphereGeometry args={[0.5, 16, 12]} /><meshStandardMaterial color={hide} roughness={0.85} /></mesh>
      <mesh position={[0.3, 0.84, 0]} scale={[0.5, 0.82, 0.5]}><sphereGeometry args={[0.4, 14, 10]} /><meshStandardMaterial color="#d9a86e" roughness={0.85} /></mesh>
      <mesh position={[0.36, 1.36, 0]} scale={[1, 0.9, 0.8]} castShadow><sphereGeometry args={[0.26, 14, 12]} /><meshStandardMaterial color={hide} roughness={0.85} /></mesh>
      <mesh position={[0.58, 1.29, 0]}><sphereGeometry args={[0.13, 12, 10]} /><meshStandardMaterial color={hideDark} roughness={0.85} /></mesh>
      {([-0.1, 0.1] as const).map((dz) => <mesh key={dz} position={[0.28, 1.64, dz]} rotation={[0, 0, -0.2]}><coneGeometry args={[0.07, 0.36, 8]} /><meshStandardMaterial color={hideDark} roughness={0.85} /></mesh>)}
      {([-0.17, 0.17] as const).map((dz) => <mesh key={dz} position={[0.32, 0.76, dz]} rotation={[0, 0, -0.7]}><cylinderGeometry args={[0.05, 0.06, 0.42, 8]} /><meshStandardMaterial color={hideDark} roughness={0.85} /></mesh>)}
    </group>
  );
}

function KangarooSanctuary() {
  return (
    <group>
      <mesh position={[0, 0.18, 0]} receiveShadow><cylinderGeometry args={[2.4, 2.6, 0.3, 36]} /><meshStandardMaterial color="#d8c07f" roughness={0.96} /></mesh>
      {Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 2.3, 0.62, Math.sin(a) * 2.3]} castShadow><boxGeometry args={[0.1, 0.9, 0.1]} /><meshStandardMaterial color="#9c6a3c" roughness={0.9} /></mesh>; })}
      {([0.78, 0.48] as const).map((y) => <mesh key={y} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[2.3, 0.045, 6, 44]} /><meshStandardMaterial color="#b07a44" roughness={0.9} /></mesh>)}
      {([[1.1, 0.6], [-0.9, 1.0], [0.2, -1.15]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0.42, z]}><coneGeometry args={[0.18, 0.42, 6]} /><meshStandardMaterial color="#a7b56a" roughness={0.95} /></mesh>)}
      <group position={[0.6, 0.3, 0.55]} rotation={[0, -0.6, 0]}><Roo s={1.05} /></group>
      <group position={[-0.95, 0.3, -0.45]} rotation={[0, 0.9, 0]}><Roo s={0.72} /></group>
    </group>
  );
}

function AflOval() {
  return (
    <group>
      <mesh position={[0, 0.34, 0]} scale={[1.35, 1, 1.05]} receiveShadow castShadow><cylinderGeometry args={[2.5, 2.78, 0.68, 48]} /><meshStandardMaterial color="#64748b" roughness={0.82} /></mesh>
      <mesh position={[0, 0.56, 0]} scale={[1.32, 1, 1.02]}><cylinderGeometry args={[2.12, 2.32, 0.5, 48]} /><meshStandardMaterial color="#475569" roughness={0.78} /></mesh>
      <mesh position={[0, 0.825, 0]} scale={[1.32, 1, 1.02]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[1.95, 48]} /><meshStandardMaterial color="#3f9a45" roughness={0.9} /></mesh>
      <mesh position={[0, 0.84, 0]} scale={[1.32, 1, 1.02]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.84, 1.95, 48]} /><meshBasicMaterial color="#eafff0" /></mesh>
      <mesh position={[0, 0.845, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.24, 0.32, 24]} /><meshBasicMaterial color="#eafff0" /></mesh>
      {([-1, 1] as const).map((sgn) => ([-0.5, -0.18, 0.18, 0.5] as const).map((dz, i) => (
        <mesh key={`${sgn}-${i}`} position={[sgn * 2.42, 0.63 + (Math.abs(dz) < 0.3 ? 0.9 : 0.52), dz]} castShadow><boxGeometry args={[0.06, Math.abs(dz) < 0.3 ? 1.8 : 1.04, 0.06]} /><meshStandardMaterial color="#f8fafc" roughness={0.6} /></mesh>
      )))}
      {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const fx = Math.cos(a) * 3.35; const fz = Math.sin(a) * 2.55; return (
        <group key={i} position={[fx, 0, fz]}>
          <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.05, 0.08, 2.8, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.5} /></mesh>
          <mesh position={[0, 2.85, 0]}><boxGeometry args={[0.52, 0.3, 0.14]} /><meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={0.6} /></mesh>
        </group>
      ); })}
    </group>
  );
}

function SydneyTower() {
  return (
    <group>
      <mesh position={[0, 0.34, 0]} receiveShadow><cylinderGeometry args={[1.4, 1.6, 0.68, 24]} /><meshStandardMaterial color="#c7cdd6" roughness={0.82} /></mesh>
      <mesh position={[0, 3.3, 0]} castShadow><cylinderGeometry args={[0.32, 0.4, 5.6, 20]} /><meshStandardMaterial color="#b6c2d2" metalness={0.2} roughness={0.5} /></mesh>
      <mesh position={[0, 6.15, 0]} castShadow><cylinderGeometry args={[1.02, 0.82, 1.4, 24]} /><meshStandardMaterial color="#e6b64c" metalness={0.4} roughness={0.38} /></mesh>
      <mesh position={[0, 6.15, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.98, 0.09, 8, 24]} /><meshStandardMaterial color="#6b551f" roughness={0.5} /></mesh>
      <mesh position={[0, 7.0, 0]}><cylinderGeometry args={[0.66, 1.0, 0.44, 24]} /><meshStandardMaterial color="#f2cd6e" metalness={0.45} roughness={0.35} /></mesh>
      <mesh position={[0, 8.5, 0]} castShadow><cylinderGeometry args={[0.035, 0.06, 2.7, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.3} /></mesh>
      <mesh position={[0, 9.95, 0]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.65} /></mesh>
    </group>
  );
}

function Queenslander() {
  return (
    <group>
      {([[-1.5, -1.4], [1.5, -1.4], [-1.5, 1.4], [1.5, 1.4]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0.6, z]}><boxGeometry args={[0.28, 1.2, 0.28]} /><meshStandardMaterial color="#8a5a3c" roughness={0.9} /></mesh>)}
      <RoundedBox args={[3.7, 2.0, 3.4]} radius={0.12} smoothness={3} position={[0, 2.2, 0]} castShadow><meshStandardMaterial color="#dbeafe" roughness={0.8} /></RoundedBox>
      <RoundedBox args={[3.8, 0.5, 3.5]} radius={0.1} smoothness={3} position={[0, 1.35, 0]} castShadow><meshStandardMaterial color="#93c5fd" roughness={0.82} /></RoundedBox>
      <mesh position={[0, 3.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.0, 1.3, 4]} /><meshStandardMaterial color="#a76555" roughness={0.85} metalness={0.1} /></mesh>
      {([-1.55, -0.52, 0.52, 1.55] as const).map((x) => <mesh key={x} position={[x, 2.0, 1.78]}><boxGeometry args={[0.12, 1.6, 0.12]} /><meshStandardMaterial color="#f8fafc" roughness={0.7} /></mesh>)}
      <mesh position={[0, 2.05, 1.79]}><planeGeometry args={[1.2, 1.3]} /><meshStandardMaterial color="#27382f" emissive="#dba84e" emissiveIntensity={0.2} roughness={0.8} /></mesh>
      <mesh position={[0, 1.05, 2.05]}><boxGeometry args={[1.1, 0.7, 0.7]} /><meshStandardMaterial color="#c98a52" roughness={0.85} /></mesh>
    </group>
  );
}

function SurfClub() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} receiveShadow><cylinderGeometry args={[2.5, 2.6, 0.3, 36]} /><meshStandardMaterial color="#f0dfa8" roughness={0.95} /></mesh>
      <RoundedBox args={[3.6, 2.2, 2.6]} radius={0.14} smoothness={3} position={[-0.3, 1.4, 0]} castShadow><meshStandardMaterial color="#557d96" roughness={0.82} /></RoundedBox>
      <mesh position={[-0.3, 3.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[2.7, 1.0, 4]} /><meshStandardMaterial color="#a36150" roughness={0.85} /></mesh>
      <mesh position={[-0.3, 1.5, 1.32]}><planeGeometry args={[2.6, 0.5]} /><meshStandardMaterial color="#eff6ff" emissive="#bfdbfe" emissiveIntensity={0.15} roughness={0.4} /></mesh>
      <RoundedBox args={[1.3, 3.4, 1.3]} radius={0.1} smoothness={3} position={[1.55, 1.9, 0.2]} castShadow><meshStandardMaterial color="#4e7386" roughness={0.8} /></RoundedBox>
      <RoundedBox args={[1.7, 1.2, 1.7]} radius={0.12} smoothness={3} position={[1.55, 3.9, 0.2]} castShadow><meshStandardMaterial color="#f8fafc" roughness={0.55} /></RoundedBox>
      {([-2.3, 2.3] as const).map((x) => (
        <group key={x} position={[x, 0.3, -1.8]}>
          <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.05, 0.07, 3.0, 8]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[0, 2.55, 0.3]}><planeGeometry args={[0.7, 0.5]} /><meshStandardMaterial color="#ef4444" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 2.05, 0.3]}><planeGeometry args={[0.7, 0.5]} /><meshStandardMaterial color="#facc15" side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </group>
  );
}

function OutbackHomestead() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} receiveShadow><cylinderGeometry args={[2.5, 2.6, 0.3, 36]} /><meshStandardMaterial color="#d98f5a" roughness={0.96} /></mesh>
      <RoundedBox args={[3.6, 2.0, 2.8]} radius={0.1} smoothness={3} position={[-0.4, 1.3, 0]} castShadow><meshStandardMaterial color="#e8dcc0" roughness={0.8} /></RoundedBox>
      <mesh position={[-0.4, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[2.7, 0.9, 4]} /><meshStandardMaterial color="#b9c1cb" metalness={0.25} roughness={0.6} /></mesh>
      <mesh position={[-0.4, 1.4, 1.5]}><boxGeometry args={[2.4, 0.12, 0.9]} /><meshStandardMaterial color="#c9b48f" roughness={0.85} /></mesh>
      {([-1.4, 0.5] as const).map((x) => <mesh key={x} position={[x, 0.7, 1.9]}><cylinderGeometry args={[0.08, 0.08, 1.1, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>)}
      <group position={[2.0, 0, 0.6]}>
        <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.12, 0.22, 3.2, 8]} /><meshStandardMaterial color="#9aa3ad" metalness={0.3} roughness={0.6} /></mesh>
        <mesh position={[0, 3.3, 0]}><sphereGeometry args={[0.14, 10, 10]} /><meshStandardMaterial color="#64748b" metalness={0.4} /></mesh>
        {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.5, 3.3, Math.sin(a) * 0.5]} rotation={[0, -a, 0.15]}><boxGeometry args={[0.9, 0.02, 0.22]} /><meshStandardMaterial color="#cbd5e1" metalness={0.2} roughness={0.6} /></mesh>; })}
      </group>
    </group>
  );
}

function LagoonPool() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} receiveShadow><cylinderGeometry args={[2.6, 2.7, 0.3, 40]} /><meshStandardMaterial color="#e9d9a6" roughness={0.95} /></mesh>
      <mesh position={[0, 0.34, 0]} scale={[1.15, 1, 0.9]}><cylinderGeometry args={[2.0, 2.0, 0.12, 40]} /><meshStandardMaterial color="#f2e6bd" roughness={0.9} /></mesh>
      <mesh position={[0, 0.42, 0]} scale={[1.1, 1, 0.85]}><cylinderGeometry args={[1.85, 1.85, 0.1, 40]} /><meshStandardMaterial color="#2ba7e0" transparent opacity={0.92} roughness={0.25} metalness={0.15} /></mesh>
      <mesh position={[-0.6, 0.45, -0.35]} scale={[1, 1, 0.85]}><cylinderGeometry args={[0.9, 0.9, 0.11, 32]} /><meshStandardMaterial color="#8fdcf6" transparent opacity={0.7} roughness={0.2} /></mesh>
      {([[1.8, 1.3, 0.55], [2.15, 1.7, 0.4]] as const).map(([x, z, r], i) => <mesh key={i} position={[x, 0.35 + r * 0.5, z]} castShadow><dodecahedronGeometry args={[r, 0]} /><meshStandardMaterial color={i ? "#b3bcc6" : "#9aa3ad"} roughness={0.9} /></mesh>)}
      <group position={[1.7, 0.3, -1.4]}>
        <mesh position={[0, 1.5, 0]} rotation={[0, 0, 0.12]} castShadow><cylinderGeometry args={[0.1, 0.16, 3.0, 8]} /><meshStandardMaterial color="#a97c46" roughness={0.85} /></mesh>
        {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.7, 3.0, Math.sin(a) * 0.7]} rotation={[0.5, -a, 0]} castShadow><coneGeometry args={[0.22, 1.4, 4]} /><meshStandardMaterial color={i % 2 ? "#3f9e56" : "#4cb264"} roughness={0.9} /></mesh>; })}
      </group>
    </group>
  );
}

/** Newer models that switch their own lights on at night (and so skip the NightLit wrapper). */
function litByItself(assetKey: string) {
  return premiumHomeStyle(assetKey) !== null || SKATE_PIECE_KEYS.has(assetKey) || RACE_PIECE_KEYS.has(assetKey) || assetKey === CARPORT_ASSET_KEY;
}

// Landmark models retained alongside the detailed reward collection.
function RewardBuilding({ assetKey, accent, tier }: { assetKey: string; accent: string; tier: number }) {
  if (assetKey === "clubhouse") return <group><Queenslander /><LandmarkDetails variant="clubhouse" /></group>;
  if (assetKey === "workshop") return <group><SurfClub /><LandmarkDetails variant="workshop" /></group>;
  if (assetKey === "observatory") return <group><SydneyTower /><LandmarkDetails variant="observatory" /></group>;
  if (assetKey === "treehouse") {
    return (
      <group>
        <mesh position={[0, 1.05, 0]} castShadow><cylinderGeometry args={[0.34, 0.42, 2.1, 10]} /><meshStandardMaterial color="#7c4a1f" roughness={0.8} /></mesh>
        <mesh position={[-0.7, 2.24, 0]} castShadow><sphereGeometry args={[0.9, 16, 10]} /><meshStandardMaterial color="#2f7d32" roughness={0.9} /></mesh>
        <mesh position={[0.55, 2.35, 0.15]} castShadow><sphereGeometry args={[1.05, 16, 10]} /><meshStandardMaterial color="#36a546" roughness={0.9} /></mesh>
        <RoundedBox args={[1.9, 1.12, 1.5]} radius={0.16} smoothness={3} position={[0, 1.85, 0]} castShadow><meshStandardMaterial color="#9a5b25" roughness={0.7} /></RoundedBox>
      </group>
    );
  }
  const wide = assetKey === "games_room";
  return (
    <group>
      <RoundedBox args={[wide ? 2.7 : 2.25, tier === 3 ? 1.72 : 1.42, wide ? 2.05 : 1.74]} radius={0.18} smoothness={3} position={[0, 0.92, 0]} castShadow>
        <meshStandardMaterial color={assetKey === "games_room" ? "#2e1065" : assetKey === "training_centre" ? "#475569" : assetKey === "workshop" ? "#9a3412" : accent} roughness={0.62} metalness={tier === 3 ? 0.18 : 0.05} />
      </RoundedBox>
      <mesh position={[0, tier === 3 ? 1.98 : 1.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[wide ? 2.1 : 1.75, 0.9, 4]} /><meshStandardMaterial color={assetKey === "games_room" ? "#7c3aed" : "#1d4ed8"} roughness={0.52} metalness={0.15} /></mesh>
      {([-0.64, 0.64] as const).map((x) => <mesh key={x} position={[x, 1.08, 0.91]}><planeGeometry args={[0.42, 0.46]} /><meshStandardMaterial color="#fde68a" emissive="#facc15" emissiveIntensity={0.55} /></mesh>)}
      {assetKey === "games_room" ? <mesh position={[0, 1.46, 0.94]}><planeGeometry args={[1.25, 0.34]} /><meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.7} /></mesh> : null}
      {assetKey === "training_centre" ? <mesh position={[0, 2.38, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.16, 0.16, 2.0, 12]} /><meshStandardMaterial color="#94a3b8" metalness={0.35} roughness={0.35} /></mesh> : null}
    </group>
  );
}

function RewardAnimalYard({ assetKey, accent, tier }: { assetKey: string; accent: string; tier: number }) {
  if (assetKey === "wildlife_habitat") return <KoalaGumTrees />;
  if (assetKey === "farmyard") return <group><OutbackHomestead /><LandmarkDetails variant="farmyard" /></group>;
  return (
    <group>
      <mesh position={[0, 0.42, 0]} receiveShadow><cylinderGeometry args={[2.35, 2.55, 0.32, 36]} /><meshStandardMaterial color={accent} roughness={0.9} /></mesh>
      {Array.from({ length: 10 }, (_, index) => {
        const angle = (index / 10) * Math.PI * 2;
        return <mesh key={index} position={[Math.cos(angle) * 2.25, 0.86, Math.sin(angle) * 2.25]} castShadow><boxGeometry args={[0.14, 0.9, 0.14]} /><meshStandardMaterial color="#f7d58a" roughness={0.82} /></mesh>;
      })}
      {assetKey === "farmyard" ? (
        <group>
          <RoundedBox args={[1.45, 1.15, 1.25]} radius={0.12} smoothness={3} position={[0, 1.23, 0]} castShadow><meshStandardMaterial color="#dc2626" roughness={0.58} /></RoundedBox>
          <mesh position={[0, 2.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[1.25, 0.75, 4]} /><meshStandardMaterial color="#facc15" /></mesh>
        </group>
      ) : assetKey === "wildlife_habitat" ? (
        <group>{[-0.72, 0.72, 0].map((x, index) => <mesh key={index} position={[x, 1.42 + index * 0.2, index ? 0.2 : -0.45]} castShadow><sphereGeometry args={[0.72, 14, 10]} /><meshStandardMaterial color={index === 1 ? "#15803d" : "#166534"} roughness={0.95} /></mesh>)}</group>
      ) : (
        <group>
          <mesh position={[0, 1.08, 0]} castShadow><sphereGeometry args={[tier === 1 ? 0.48 : 0.62, 18, 12]} /><meshStandardMaterial color={assetKey === "bunny_garden" ? "#f8fafc" : assetKey === "pony_paddock" ? "#92400e" : "#f59e0b"} roughness={0.68} /></mesh>
          <mesh position={[0.52, 1.34, 0.08]} castShadow><sphereGeometry args={[0.32, 14, 10]} /><meshStandardMaterial color={assetKey === "bunny_garden" ? "#f8fafc" : assetKey === "pony_paddock" ? "#92400e" : "#f59e0b"} roughness={0.68} /></mesh>
        </group>
      )}
    </group>
  );
}

function RewardPlayPlace({ assetKey, tier }: { assetKey: string; tier: number }) {
  if (assetKey === "water_park") return <LagoonPool />;
  if (assetKey === "adventure_playground") {
    return (
      <group>
        <mesh position={[0, 0.42, 0]} receiveShadow><cylinderGeometry args={[2.45, 2.65, 0.3, 36]} /><meshStandardMaterial color="#fef3c7" roughness={0.88} /></mesh>
        <mesh position={[-0.75, 1.34, 0]} castShadow><coneGeometry args={[0.82, 1.75, 4]} /><meshStandardMaterial color="#f97316" /></mesh>
        <mesh position={[0.75, 1.34, 0]} castShadow><coneGeometry args={[0.82, 1.75, 4]} /><meshStandardMaterial color="#2563eb" /></mesh>
        <mesh position={[0, 1.52, 0]} castShadow><boxGeometry args={[2.0, 0.22, 0.22]} /><meshStandardMaterial color="#fde68a" /></mesh>
      </group>
    );
  }
  if (assetKey === "trampoline_park") {
    return (
      <group>
        <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[1.85, 2.05, 0.45, 36]} /><meshStandardMaterial color="#111827" roughness={0.55} /></mesh>
        <mesh position={[0, 0.82, 0]} castShadow><cylinderGeometry args={[1.52, 1.65, 0.12, 36]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 1.85, 0]} castShadow><sphereGeometry args={[0.28, 14, 10]} /><meshStandardMaterial color="#facc15" emissive="#fde047" emissiveIntensity={0.35} /></mesh>
      </group>
    );
  }
  return (
    <group>
      <mesh position={[0, 0.43, 0]} receiveShadow><cylinderGeometry args={[tier === 3 ? 2.35 : 1.95, tier === 3 ? 2.55 : 2.1, 0.36, 40]} /><meshStandardMaterial color="#075985" roughness={0.5} metalness={0.08} /></mesh>
      <mesh position={[0, 0.68, 0]}><cylinderGeometry args={[tier === 3 ? 2.02 : 1.62, tier === 3 ? 2.1 : 1.72, 0.16, 40]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.18} roughness={0.32} /></mesh>
      {assetKey === "water_park" || assetKey === "splash_pool" ? <mesh position={[0.44, 1.7, 0.1]} rotation={[0, 0, -0.52]} castShadow><torusGeometry args={[0.82, 0.12, 12, 28, Math.PI * 1.35]} /><meshStandardMaterial color="#f97316" /></mesh> : null}
    </group>
  );
}

function RewardSpecialPlace({ assetKey, accent, tier }: { assetKey: string; accent: string; tier: number }) {
  if (assetKey === "sports_stadium") return <AflOval />;
  if (assetKey === "pet_sanctuary") return <KangarooSanctuary />;
  if (assetKey === "cinema" || assetKey === "arcade") {
    return (
      <group>
        <RoundedBox args={[2.7, 1.72, 1.85]} radius={0.18} smoothness={3} position={[0, 1.1, 0]} castShadow><meshStandardMaterial color={assetKey === "cinema" ? "#7f1d1d" : "#581c87"} roughness={0.55} metalness={0.08} /></RoundedBox>
        <mesh position={[0, 2.16, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[2.0, 0.72, 4]} /><meshStandardMaterial color={assetKey === "cinema" ? "#facc15" : "#a855f7"} emissive={assetKey === "arcade" ? "#7c3aed" : "#000000"} emissiveIntensity={0.3} /></mesh>
        <mesh position={[0, 1.55, 0.96]}><planeGeometry args={[1.55, 0.42]} /><meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={0.65} /></mesh>
      </group>
    );
  }
  // Aussie BBQ Backyard (party_house) falls back to the accent house shell.
  return <RewardBuilding assetKey="party_house" accent={accent} tier={tier} />;
}

export function RewardPlotObject({ item, accent, tier, tint, buildingStyle }: { item: EconomyItem; accent: string; tier: number; tint?: string; buildingStyle?: VillageStyle }) {
  const assetKey = typeof item.metadata.worldAssetKey === "string" ? item.metadata.worldAssetKey : "";
  const category = typeof item.metadata.marketplaceCategory === "string" ? item.metadata.marketplaceCategory : "";
  if (category === "world_basic") return <StarterScenery assetKey={assetKey} tint={tint} />;
  const homeStyle = premiumHomeStyle(assetKey);
  if (homeStyle) return <PlacedPremiumHome style={homeStyle} />;
  if (REALM_BUILDING_KEYS.has(assetKey)) return <RealmBuildingModel assetKey={assetKey} tint={tint} />;
  if (isVillageBuilding(assetKey)) return <VillageBuilding assetKey={assetKey} style={buildingStyle} tint={tint} />;
  if (isTrainAsset(assetKey) && assetKey !== "rail_train") return <TrainUnit asset={assetKey}/>;
  if (COLLECTION_REWARD_KEYS.has(assetKey)) return <CollectionReward assetKey={assetKey} tint={tint} />;
  if (["wildlife_habitat", "bunny_garden", "puppy_yard", "pet_sanctuary"].includes(assetKey)) return <AustralianHabitat assetKey={assetKey} />;
  if (AUSTRALIAN_PLACE_KEYS.has(assetKey)) return <AustralianPlace assetKey={assetKey} />;
  if (DETAILED_REWARD_KEYS.has(assetKey)) return <DetailedReward assetKey={assetKey} />;
  if (category === "animals") return <RewardAnimalYard assetKey={assetKey} accent={accent} tier={tier} />;
  if (category === "pools_play") return <RewardPlayPlace assetKey={assetKey} tier={tier} />;
  if (category === "special") return <RewardSpecialPlace assetKey={assetKey} accent={accent} tier={tier} />;
  return <RewardBuilding assetKey={assetKey} accent={accent} tier={tier} />;
}

// A eucalyptus / gum tree: pale mottled trunk, a couple of branches and a sparse
// blue-green canopy. Shared by the standalone gum tree and the koala's tree.
function StarterGum({ canopyColor = "#8fae86" }: { canopyColor?: string }) {
  return <group scale={[1,1.3,1]}><Tree variant="gum_tree" tint={canopyColor}/></group>;
}

// `tint`, when set, recolours only the item's designated paint surface (petals,
// foliage, canopy, cloth, cap, water, glow…). Structural parts — trunks, poles,
// posts, stems, basins — keep their fixed colours so the recolour always reads.
function StarterScenery({ assetKey, tint }: { assetKey: string; tint?: string }) {
  // The free Defence pieces (laser gate, scanner tower) are upgradeable set pieces.
  const defence = premiumHomeStyle(assetKey);
  if (defence) return <PlacedPremiumHome style={defence} />;
  if (SKATE_PIECE_KEYS.has(assetKey)) return <PlacedSkatePiece assetKey={assetKey} />;
  if (RACE_PIECE_KEYS.has(assetKey)) return <PlacedRacePiece assetKey={assetKey} />;
  if (RAIL_KEYS.has(assetKey)) return <group><RailTrack asset={assetKey}/>{assetKey === "rail_train" && <StarterTrain/>}</group>;
  if (assetKey === CARPORT_ASSET_KEY) return <PlacedCarport />;
  if (COLLECTION_SCENERY_KEYS.has(assetKey)) return <CollectionScenery assetKey={assetKey} tint={tint} />;
  if (FORTRESS_SCENERY_KEYS.has(assetKey)) return <FortressScenery assetKey={assetKey} tint={tint} />;
  if (WILDLIFE_KEYS.has(assetKey)) return <WildlifeScenery assetKey={assetKey} tint={tint} />;
  if (REFERENCE_PROP_KEYS.has(assetKey)) return <ReferenceProp assetKey={assetKey} tint={tint} />;
  if (DETAILED_SCENERY_KEYS.has(assetKey)) return <DetailedScenery assetKey={assetKey} tint={tint} />;
  const t = (fallback: string) => tint ?? fallback;
  if (assetKey === "flower_bed") return <group><mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.72, 0.82, 0.24, 20]} /><meshStandardMaterial color="#5d3b24" roughness={1} /></mesh>{[[0.3, "#f472b6"], [-0.28, "#facc15"], [0, "#a78bfa"]].map(([x, color], index) => <mesh key={index} position={[Number(x), 0.48, index === 2 ? 0.25 : -0.08]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color={t(String(color))} /></mesh>)}</group>;

  if (assetKey === "palm_tree") return <group>
    {/* curved two-segment trunk with ring texture */}
    <mesh position={[0, 0.75, 0]} rotation={[0, 0, 0.05]} castShadow><cylinderGeometry args={[0.2, 0.28, 1.5, 8]} /><meshStandardMaterial color="#9a6b3f" roughness={0.9} /></mesh>
    <mesh position={[0.14, 2.05, 0]} rotation={[0, 0, 0.17]} castShadow><cylinderGeometry args={[0.14, 0.2, 1.7, 8]} /><meshStandardMaterial color="#a5764a" roughness={0.9} /></mesh>
    {([0.5, 1.0, 1.5, 2.0, 2.5] as const).map((y, i) => <mesh key={i} position={[y * 0.05, y, 0]} rotation={[0, 0, 0.1]}><cylinderGeometry args={[0.215, 0.215, 0.09, 8]} /><meshStandardMaterial color="#7e552f" roughness={0.92} /></mesh>)}
    {/* drooping fronds */}
    {Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return <mesh key={i} position={[0.28 + Math.cos(a) * 0.3, 2.85, Math.sin(a) * 0.3]} rotation={[0.95, -a, 0]} castShadow><coneGeometry args={[0.17, 2.0, 4]} /><meshStandardMaterial color={t(i % 2 ? "#2f9e6f" : "#37b07d")} roughness={0.9} /></mesh>; })}
    {([[-0.12, 0.1], [0.16, -0.06], [0.05, 0.16]] as const).map(([x, z], i) => <mesh key={i} position={[0.28 + x, 2.72, z]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#6b4423" roughness={0.8} /></mesh>)}
  </group>;

  if (assetKey === "shrub") return <group>
    {([[0, 0.52, 0, 0.6], [-0.44, 0.42, 0.12, 0.46], [0.42, 0.44, -0.1, 0.48], [0.12, 0.82, 0.05, 0.44], [-0.2, 0.68, -0.34, 0.38], [0.3, 0.72, 0.32, 0.36]] as const).map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color={t(["#4d9b46", "#3f8f3a", "#57b85a", "#469544", "#3a8738", "#50a84c"][i])} roughness={0.95} /></mesh>)}
  </group>;

  if (assetKey === "hedge") return <group>
    {/* one cell wide so hedges abut into a continuous run */}
    <RoundedBox args={[2.0, 1.05, 0.9]} radius={0.1} smoothness={3} position={[0, 0.58, 0]} castShadow><meshStandardMaterial color={t("#3c7a3a")} roughness={0.98} /></RoundedBox>
    {Array.from({ length: 4 }, (_, i) => <mesh key={i} position={[-0.75 + i * 0.5, 1.12, 0]}><sphereGeometry args={[0.32, 10, 8]} /><meshStandardMaterial color={t("#478a42")} roughness={0.98} /></mesh>)}
  </group>;

  if (assetKey === "toadstool") return <group>
    <mesh position={[0, 0.36, 0]} castShadow><cylinderGeometry args={[0.16, 0.2, 0.72, 10]} /><meshStandardMaterial color="#f5efe0" roughness={0.85} /></mesh>
    <mesh position={[0, 0.72, 0]} castShadow><sphereGeometry args={[0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={t("#e05a52")} roughness={0.6} /></mesh>
    {([[0.2, 0.86, 0.12], [-0.22, 0.82, 0.05], [0.05, 0.96, -0.2], [-0.05, 0.9, 0.24]] as const).map(([x, y, z], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial color="#fdf6ec" /></mesh>)}
  </group>;

  if (assetKey === "log") return <group>
    <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.32, 0.32, 1.9, 12]} /><meshStandardMaterial color={t("#8a5a34")} roughness={0.95} /></mesh>
    {([-0.95, 0.95] as const).map((x) => <mesh key={x} position={[x, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.33, 0.33, 0.05, 12]} /><meshStandardMaterial color="#b98a5e" roughness={0.9} /></mesh>)}
    <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 1.95, 8]} /><meshStandardMaterial color="#7a4d2c" roughness={0.95} /></mesh>
  </group>;

  if (assetKey === "boulder") return <group>
    <mesh position={[0, 0.6, 0]} scale={[1.3, 1, 1.1]} castShadow><dodecahedronGeometry args={[0.9, 0]} /><meshStandardMaterial color={t("#8b95a1")} roughness={0.92} flatShading /></mesh>
    <mesh position={[0.72, 0.32, 0.32]} castShadow><dodecahedronGeometry args={[0.42, 0]} /><meshStandardMaterial color={t("#7c8792")} roughness={0.92} flatShading /></mesh>
  </group>;

  if (assetKey === "rock_pile") return <group>
    {([[0, 0.28, 0, 0.42], [0.45, 0.2, 0.12, 0.3], [-0.36, 0.18, -0.12, 0.26], [0.12, 0.22, -0.42, 0.28]] as const).map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow><dodecahedronGeometry args={[r, 0]} /><meshStandardMaterial color={t(i % 2 ? "#9aa4af" : "#828c98")} roughness={0.9} flatShading /></mesh>)}
  </group>;

  if (assetKey === "pond") return <group>
    <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.25, 32]} /><meshStandardMaterial color={t("#3aa0c8")} roughness={0.22} metalness={0.1} transparent opacity={0.92} /></mesh>
    <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[1.28, 0.14, 8, 32]} /><meshStandardMaterial color="#8a8f96" roughness={0.9} /></mesh>
    {([[1.0, 0.55], [-0.85, 0.8], [0.2, -1.15]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0.16, z]} castShadow><dodecahedronGeometry args={[0.2, 0]} /><meshStandardMaterial color="#9aa4af" roughness={0.9} flatShading /></mesh>)}
  </group>;

  if (assetKey === "fountain") return <group>
    <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[1.1, 1.2, 0.4, 24]} /><meshStandardMaterial color="#b8bec6" roughness={0.85} /></mesh>
    <mesh position={[0, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.98, 24]} /><meshStandardMaterial color={t("#38bdf8")} roughness={0.22} metalness={0.1} /></mesh>
    <mesh position={[0, 0.78, 0]} castShadow><cylinderGeometry args={[0.2, 0.32, 0.95, 16]} /><meshStandardMaterial color="#c9ced4" roughness={0.8} /></mesh>
    <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.52, 0.4, 0.16, 20]} /><meshStandardMaterial color="#b8bec6" roughness={0.82} /></mesh>
    <mesh position={[0, 1.52, 0]}><sphereGeometry args={[0.14, 10, 10]} /><meshStandardMaterial color={t("#7dd3fc")} emissive={t("#38bdf8")} emissiveIntensity={0.35} /></mesh>
  </group>;

  if (assetKey === "bridge") return <group>
    {Array.from({ length: 9 }, (_, i) => { const p = i / 8 - 0.5; const x = p * 2.7; const y = 0.5 + 0.32 * (1 - (2 * p) * (2 * p)); return <mesh key={i} position={[x, y, 0]} castShadow><boxGeometry args={[0.34, 0.1, 1.3]} /><meshStandardMaterial color={t(i % 2 ? "#a4713f" : "#8f5f2c")} roughness={0.9} /></mesh>; })}
    {([-0.6, 0.6] as const).map((z) => Array.from({ length: 9 }, (_, i) => { const p = i / 8 - 0.5; const x = p * 2.7; const y = 0.5 + 0.32 * (1 - (2 * p) * (2 * p)); return <mesh key={`${z}-${i}`} position={[x, y + 0.3, z]}><boxGeometry args={[0.34, 0.06, 0.06]} /><meshStandardMaterial color="#6f4a24" roughness={0.9} /></mesh>; }))}
    {([[-1.28, -0.6], [1.28, -0.6], [-1.28, 0.6], [1.28, 0.6]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0.5, z]} castShadow><boxGeometry args={[0.1, 0.5, 0.1]} /><meshStandardMaterial color="#6f4a24" roughness={0.9} /></mesh>)}
  </group>;

  if (assetKey === "flag") return <group>
    <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 2.2, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.5} /></mesh>
    <mesh position={[0.42, 1.85, 0]} castShadow><boxGeometry args={[0.8, 0.5, 0.03]} /><meshStandardMaterial color={t("#2563eb")} roughness={0.6} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 2.22, 0]}><sphereGeometry args={[0.08, 10, 10]} /><meshStandardMaterial color="#f5c451" metalness={0.4} roughness={0.4} /></mesh>
  </group>;

  if (assetKey === "umbrella") return <group>
    <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.35, 0.42, 0.12, 16]} /><meshStandardMaterial color="#64748b" roughness={0.8} /></mesh>
    <mesh position={[0, 0.95, 0]} castShadow><cylinderGeometry args={[0.05, 0.05, 1.9, 8]} /><meshStandardMaterial color="#8a8f96" metalness={0.3} roughness={0.5} /></mesh>
    <mesh position={[0, 1.92, 0]} castShadow><coneGeometry args={[1.3, 0.72, 10]} /><meshStandardMaterial color={t("#f2704a")} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 2.3, 0]}><sphereGeometry args={[0.08, 8, 8]} /><meshStandardMaterial color={t("#e2603c")} /></mesh>
  </group>;

  if (assetKey === "signpost") return <group>
    <mesh position={[0, 0.7, 0]} castShadow><cylinderGeometry args={[0.07, 0.08, 1.4, 8]} /><meshStandardMaterial color="#8a5a34" roughness={0.9} /></mesh>
    <mesh position={[0.14, 1.16, 0]} castShadow><boxGeometry args={[0.72, 0.36, 0.08]} /><meshStandardMaterial color={t("#a16207")} roughness={0.85} /></mesh>
    <mesh position={[0.14, 1.16, 0.05]}><boxGeometry args={[0.6, 0.24, 0.02]} /><meshStandardMaterial color="#fde68a" roughness={0.7} /></mesh>
  </group>;

  if (assetKey === "balloons") return <group>
    {([["#e0518a", 0.35, 2.0, 0.1], ["#38bdf8", -0.3, 2.16, -0.05], ["#facc15", 0.14, 2.36, 0.2]] as const).map(([c, x, y, z], i) => <group key={i}>
      <mesh position={[x, y, z]} castShadow><sphereGeometry args={[0.32, 14, 12]} /><meshStandardMaterial color={t(c)} roughness={0.35} /></mesh>
      <mesh position={[x, y - 0.34, z]}><coneGeometry args={[0.05, 0.1, 6]} /><meshStandardMaterial color={t(c)} /></mesh>
    </group>)}
    {([[0.35, 2.0, 0.1], [-0.3, 2.16, -0.05], [0.14, 2.36, 0.2]] as const).map(([x, y, z], i) => { const len = y - 0.44; return <mesh key={i} position={[x / 2, 0.44 + len / 2, z / 2]} rotation={[0, 0, -Math.atan2(x, len)]}><cylinderGeometry args={[0.008, 0.008, len * 1.04, 4]} /><meshStandardMaterial color="#cbd5e1" /></mesh>; })}
  </group>;

  if (assetKey === "gum_tree") return <StarterGum canopyColor={t("#8fae86")} />;

  if (assetKey === "kangaroo") return <group>
    {/* heavy tail sweeping down to the ground */}
    <mesh position={[0, 0.5, -0.5]} rotation={[0.5, 0, 0]} castShadow><cylinderGeometry args={[0.12, 0.26, 1.0, 8]} /><meshStandardMaterial color={t("#9a8467")} roughness={0.85} /></mesh>
    <mesh position={[0, 0.16, -0.95]} rotation={[1.2, 0, 0]} castShadow><cylinderGeometry args={[0.06, 0.14, 0.7, 8]} /><meshStandardMaterial color={t("#9a8467")} roughness={0.85} /></mesh>
    {/* hind foot */}
    <mesh position={[0, 0.1, 0.08]} castShadow><boxGeometry args={[0.34, 0.14, 0.72]} /><meshStandardMaterial color={t("#7c6851")} roughness={0.85} /></mesh>
    {/* haunch + upright torso leaning forward */}
    <mesh position={[0, 0.56, -0.12]} scale={[0.85, 1, 0.75]} castShadow><sphereGeometry args={[0.42, 16, 12]} /><meshStandardMaterial color={t("#9a8467")} roughness={0.85} /></mesh>
    <mesh position={[0, 1.12, 0.06]} rotation={[-0.22, 0, 0]} scale={[0.6, 0.95, 0.55]} castShadow><sphereGeometry args={[0.52, 16, 12]} /><meshStandardMaterial color={t("#9a8467")} roughness={0.85} /></mesh>
    <mesh position={[0, 1.06, 0.3]} rotation={[-0.22, 0, 0]} scale={[0.42, 0.82, 0.4]}><sphereGeometry args={[0.5, 14, 12]} /><meshStandardMaterial color="#c8bda6" roughness={0.85} /></mesh>
    {/* head + muzzle */}
    <mesh position={[0, 1.7, 0.24]} scale={[0.62, 0.78, 0.95]} castShadow><sphereGeometry args={[0.3, 14, 12]} /><meshStandardMaterial color={t("#9a8467")} roughness={0.85} /></mesh>
    <mesh position={[0, 1.62, 0.5]} scale={[0.55, 0.55, 1]}><sphereGeometry args={[0.16, 10, 10]} /><meshStandardMaterial color={t("#9a8467")} /></mesh>
    <mesh position={[0, 1.58, 0.63]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#2a2018" /></mesh>
    {/* tall ears */}
    {([-0.13, 0.13] as const).map((dx) => <mesh key={dx} position={[dx, 2.04, 0.16]} rotation={[-0.15, 0, -dx * 0.8]} castShadow><coneGeometry args={[0.08, 0.42, 8]} /><meshStandardMaterial color={t("#9a8467")} /></mesh>)}
    {/* small forearms + eyes */}
    {([-0.18, 0.18] as const).map((dx) => <mesh key={dx} position={[dx, 1.22, 0.38]} rotation={[1.0, 0, 0]}><cylinderGeometry args={[0.045, 0.06, 0.36, 6]} /><meshStandardMaterial color={t("#7c6851")} /></mesh>)}
    {([-0.12, 0.12] as const).map((dx) => <mesh key={dx} position={[dx, 1.76, 0.46]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
  </group>;

  if (assetKey === "koala") return <group>
    <StarterGum />
    {/* koala clinging to the trunk */}
    <group position={[0, 1.7, 0.36]} scale={0.62}>
      <mesh position={[0, 0, 0]} scale={[0.82, 0.95, 0.72]} castShadow><sphereGeometry args={[0.42, 16, 12]} /><meshStandardMaterial color={t("#9ba3a8")} roughness={0.92} /></mesh>
      <mesh position={[0, -0.05, 0.2]} scale={[0.55, 0.72, 0.4]}><sphereGeometry args={[0.34, 12, 10]} /><meshStandardMaterial color="#cdd3d6" roughness={0.9} /></mesh>
      <mesh position={[0, 0.5, 0.08]} castShadow><sphereGeometry args={[0.3, 16, 12]} /><meshStandardMaterial color={t("#9ba3a8")} roughness={0.9} /></mesh>
      {([-0.29, 0.29] as const).map((dx) => <mesh key={dx} position={[dx, 0.62, 0]} castShadow><sphereGeometry args={[0.18, 12, 10]} /><meshStandardMaterial color={t("#9ba3a8")} /></mesh>)}
      {([-0.29, 0.29] as const).map((dx) => <mesh key={dx} position={[dx, 0.62, 0.06]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#eef0f1" /></mesh>)}
      <mesh position={[0, 0.44, 0.3]} scale={[0.9, 1.25, 0.7]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#2b2320" /></mesh>
      {([-0.13, 0.13] as const).map((dx) => <mesh key={dx} position={[dx, 0.56, 0.26]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
      {([-0.34, 0.34] as const).map((dx) => <mesh key={dx} position={[dx, 0.02, -0.02]} rotation={[0, 0, -dx * 1.8]}><cylinderGeometry args={[0.07, 0.08, 0.5, 6]} /><meshStandardMaterial color={t("#8a939a")} /></mesh>)}
    </group>
  </group>;

  if (assetKey === "wombat") return <group>
    <mesh position={[0, 0.45, 0]} scale={[1.15, 0.9, 1.4]} castShadow><sphereGeometry args={[0.5, 18, 14]} /><meshStandardMaterial color={t("#8a7358")} roughness={0.92} /></mesh>
    <mesh position={[0, 0.42, 0.72]} scale={[1.1, 0.95, 0.9]} castShadow><sphereGeometry args={[0.36, 16, 12]} /><meshStandardMaterial color={t("#8a7358")} /></mesh>
    {([-0.22, 0.22] as const).map((dx) => <mesh key={dx} position={[dx, 0.72, 0.66]} castShadow><sphereGeometry args={[0.11, 10, 8]} /><meshStandardMaterial color={t("#8a7358")} /></mesh>)}
    {([-0.22, 0.22] as const).map((dx) => <mesh key={dx} position={[dx, 0.72, 0.71]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#6b5844" /></mesh>)}
    <mesh position={[0, 0.34, 1.04]} scale={[1.1, 0.8, 0.8]}><sphereGeometry args={[0.16, 12, 10]} /><meshStandardMaterial color={t("#8a7358")} /></mesh>
    <mesh position={[0, 0.32, 1.18]}><sphereGeometry args={[0.09, 10, 10]} /><meshStandardMaterial color="#33271c" /></mesh>
    {([-0.16, 0.16] as const).map((dx) => <mesh key={dx} position={[dx, 0.5, 0.98]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
    {([[-0.32, 0.42], [0.32, 0.42], [-0.32, -0.42], [0.32, -0.42]] as const).map(([x, z], i) => <mesh key={i} position={[x, 0.1, z]} castShadow><cylinderGeometry args={[0.14, 0.15, 0.2, 8]} /><meshStandardMaterial color={t("#6f5a42")} /></mesh>)}
  </group>;

  if (assetKey === "emu") return <group>
    {([-0.13, 0.13] as const).map((dx) => <mesh key={dx} position={[dx, 0.45, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, 0.9, 6]} /><meshStandardMaterial color="#6b6156" /></mesh>)}
    {([-0.13, 0.13] as const).map((dx) => <mesh key={dx} position={[dx, 0.02, 0.1]}><boxGeometry args={[0.17, 0.06, 0.3]} /><meshStandardMaterial color="#6b6156" /></mesh>)}
    {([[0, 1.05, 0, 0.55], [0.32, 1.1, -0.18, 0.36], [-0.32, 1.02, -0.12, 0.36], [0, 1.3, -0.32, 0.34], [0.18, 0.85, 0.25, 0.3], [-0.2, 0.9, 0.2, 0.3], [0, 1.2, 0.2, 0.32]] as const).map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color={t("#6f6154")} roughness={1} /></mesh>)}
    <mesh position={[0, 1.65, 0.15]} rotation={[0.2, 0, 0]} castShadow><cylinderGeometry args={[0.08, 0.12, 1.0, 8]} /><meshStandardMaterial color="#4a453d" roughness={0.95} /></mesh>
    <mesh position={[0, 2.12, 0.24]} rotation={[0.1, 0, 0]} castShadow><cylinderGeometry args={[0.07, 0.09, 0.55, 8]} /><meshStandardMaterial color="#3f3a34" roughness={0.95} /></mesh>
    <mesh position={[0, 2.4, 0.3]} castShadow><sphereGeometry args={[0.13, 12, 10]} /><meshStandardMaterial color="#3f3a34" /></mesh>
    <mesh position={[0, 2.38, 0.44]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.05, 0.18, 8]} /><meshStandardMaterial color="#2f2a26" /></mesh>
    {([-0.07, 0.07] as const).map((dx) => <mesh key={dx} position={[dx, 2.45, 0.4]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
  </group>;

  if (assetKey === "kookaburra") return <group>
    <StarterGum />
    {/* kookaburra perched on a branch up in the tree */}
    <group position={[0.42, 2.5, 0.5]} scale={0.6}>
      <mesh position={[0, 0.28, -0.15]} rotation={[0.2, 0.4, Math.PI / 2]}><cylinderGeometry args={[0.045, 0.06, 0.7, 8]} /><meshStandardMaterial color="#6f4a2c" /></mesh>
      {([-0.09, 0.09] as const).map((dx) => <mesh key={dx} position={[dx, 0.33, 0.02]}><cylinderGeometry args={[0.02, 0.02, 0.16, 6]} /><meshStandardMaterial color="#5a4a30" /></mesh>)}
      <mesh position={[0, 0.72, 0]} scale={[0.8, 0.98, 1]} castShadow><sphereGeometry args={[0.34, 16, 12]} /><meshStandardMaterial color={t("#f2ece0")} roughness={0.9} /></mesh>
      <mesh position={[0, 0.82, -0.16]} scale={[0.9, 0.82, 0.7]}><sphereGeometry args={[0.3, 14, 10]} /><meshStandardMaterial color="#7c5f3e" /></mesh>
      {([-1, 1] as const).map((s) => <mesh key={s} position={[s * 0.3, 0.72, -0.05]} rotation={[0, 0, s * 0.2]} scale={[0.4, 0.85, 0.5]}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#3f7d9c" roughness={0.7} /></mesh>)}
      <mesh position={[0, 1.06, 0.06]} castShadow><sphereGeometry args={[0.26, 14, 12]} /><meshStandardMaterial color={t("#f2ece0")} /></mesh>
      <mesh position={[0, 1.2, 0.0]} scale={[0.9, 0.5, 0.9]}><sphereGeometry args={[0.24, 12, 8]} /><meshStandardMaterial color="#7c5f3e" /></mesh>
      {([-1, 1] as const).map((s) => <mesh key={s} position={[s * 0.16, 1.06, 0.12]} scale={[1.4, 0.5, 0.6]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#6f5636" /></mesh>)}
      <mesh position={[0, 1.0, 0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow><coneGeometry args={[0.09, 0.4, 8]} /><meshStandardMaterial color="#33302a" /></mesh>
      <mesh position={[0, 0.66, -0.38]} rotation={[0.4, 0, 0]}><boxGeometry args={[0.24, 0.06, 0.4]} /><meshStandardMaterial color="#6a4f30" /></mesh>
      {([-0.1, 0.1] as const).map((dx) => <mesh key={dx} position={[dx, 1.12, 0.2]}><sphereGeometry args={[0.038, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
    </group>
  </group>;

  if (assetKey === "echidna") return <group>
    <mesh position={[0, 0.3, 0]} scale={[1, 0.7, 1.3]} castShadow><sphereGeometry args={[0.42, 16, 12]} /><meshStandardMaterial color={t("#5c4a35")} roughness={1} /></mesh>
    {Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; const r = 0.28 + (i % 3) * 0.035; const x = Math.cos(a) * r; const z = Math.sin(a) * r * 1.3; const y = 0.42 + (i % 4) * 0.05; return <mesh key={i} position={[x, y, z]} rotation={[Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75]} castShadow><coneGeometry args={[0.038, 0.44, 5]} /><meshStandardMaterial color={i % 3 === 0 ? "#b89a5e" : "#cdb079"} roughness={0.85} /></mesh>; })}
    {/* long slender down-curved snout */}
    <mesh position={[0, 0.2, 0.66]} rotation={[Math.PI / 2 + 0.4, 0, 0]} castShadow><cylinderGeometry args={[0.03, 0.07, 0.6, 8]} /><meshStandardMaterial color={t("#4a3a28")} /></mesh>
    <mesh position={[0, 0.06, 0.9]}><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>
    {([-0.1, 0.1] as const).map((dx) => <mesh key={dx} position={[dx, 0.36, 0.42]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
  </group>;

  if (assetKey === "cockatoo") return <group>
    <mesh position={[0, 0.25, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.7, 8]} /><meshStandardMaterial color="#6f4a2c" /></mesh>
    <mesh position={[0, 0.75, 0]} scale={[0.78, 1.02, 0.85]} castShadow><sphereGeometry args={[0.34, 16, 12]} /><meshStandardMaterial color={t("#f8fafc")} roughness={0.85} /></mesh>
    <mesh position={[0, 1.16, 0.05]} castShadow><sphereGeometry args={[0.25, 14, 12]} /><meshStandardMaterial color={t("#f8fafc")} /></mesh>
    {/* swept sulphur crest */}
    {([-0.1, -0.02, 0.06, 0.14] as const).map((dx, i) => <mesh key={i} position={[dx, 1.42 + i * 0.02, -0.04]} rotation={[-0.5 + i * 0.12, 0, 0.18 - i * 0.09]} castShadow><coneGeometry args={[0.05, 0.42, 5]} /><meshStandardMaterial color="#f5d130" roughness={0.7} /></mesh>)}
    {/* hooked dark beak + yellow cheek */}
    <mesh position={[0, 1.08, 0.24]} rotation={[Math.PI / 2 + 0.5, 0, 0]} castShadow><coneGeometry args={[0.09, 0.26, 8]} /><meshStandardMaterial color="#2f2a26" /></mesh>
    {([-0.2, 0.2] as const).map((dx) => <mesh key={dx} position={[dx, 1.12, 0.13]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#f5d130" /></mesh>)}
    <mesh position={[0, 0.66, -0.32]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.2, 0.05, 0.34]} /><meshStandardMaterial color={t("#eef1f4")} /></mesh>
    {([-0.09, 0.09] as const).map((dx) => <mesh key={dx} position={[dx, 1.2, 0.18]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#1f1512" /></mesh>)}
  </group>;

  if (assetKey === "castle_wall") return <group>
    {/* one cell wide (~2 m) so segments tile seamlessly side by side; tall for a
       properly imposing rampart */}
    <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[1.98, 3.0, 0.7]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>
    {([0.7, 1.4, 2.1, 2.7] as const).map((y) => <mesh key={y} position={[0, y, 0.36]}><boxGeometry args={[1.98, 0.05, 0.02]} /><meshStandardMaterial color="#6f6355" roughness={0.95} /></mesh>)}
    {([-0.66, 0, 0.66] as const).map((x) => <mesh key={x} position={[x, 3.25, 0]} castShadow><boxGeometry args={[0.5, 0.5, 0.7]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>)}
  </group>;

  if (assetKey === "castle_corner") return <group>
    <mesh position={[0, 1.65, 0]} castShadow><boxGeometry args={[1.15, 3.3, 1.15]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>
    {([[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]] as const).map(([x, z], i) => <mesh key={i} position={[x, 3.55, z]} castShadow><boxGeometry args={[0.42, 0.5, 0.42]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>)}
  </group>;

  if (assetKey === "castle_gate") return <group>
    {([-1.65, 1.65] as const).map((x) => <mesh key={x} position={[x, 1.5, 0]} castShadow><boxGeometry args={[1.0, 3.0, 1.0]} /><meshStandardMaterial color={t("#8f8271")} roughness={0.9} /></mesh>)}
    {([-1.65, 1.65] as const).flatMap((x) => ([-0.3, 0.3] as const).map((z) => <mesh key={`${x}-${z}`} position={[x, 3.15, z]} castShadow><boxGeometry args={[0.42, 0.5, 0.42]} /><meshStandardMaterial color={t("#8f8271")} roughness={0.9} /></mesh>))}
    <mesh position={[0, 2.3, 0]} castShadow><boxGeometry args={[2.4, 1.0, 0.9]} /><meshStandardMaterial color={t("#8f8271")} roughness={0.9} /></mesh>
    <mesh position={[0, 0.9, 0.15]}><boxGeometry args={[1.3, 1.8, 0.6]} /><meshStandardMaterial color="#241a10" roughness={0.9} /></mesh>
    <mesh position={[0, 1.75, 0.2]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.95, 0.95, 0.5]} /><meshStandardMaterial color="#241a10" roughness={0.9} /></mesh>
    {([-0.4, 0, 0.4] as const).map((x) => <mesh key={x} position={[x, 0.9, 0.42]}><boxGeometry args={[0.06, 1.7, 0.05]} /><meshStandardMaterial color="#4a4038" metalness={0.4} roughness={0.5} /></mesh>)}
  </group>;

  if (assetKey === "castle_turret") return <group>
    <mesh position={[0, 1.8, 0]} castShadow><cylinderGeometry args={[0.85, 0.95, 3.6, 12]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>
    {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.9, 3.7, Math.sin(a) * 0.9]} rotation={[0, -a, 0]} castShadow><boxGeometry args={[0.3, 0.5, 0.3]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>; })}
    <mesh position={[0, 4.6, 0]} castShadow><coneGeometry args={[1.05, 1.7, 12]} /><meshStandardMaterial color="#26324f" roughness={0.7} /></mesh>
    <mesh position={[0, 5.6, 0]}><cylinderGeometry args={[0.03, 0.03, 0.6, 6]} /><meshStandardMaterial color="#caa250" metalness={0.4} roughness={0.45} /></mesh>
    <mesh position={[0.18, 5.75, 0]}><boxGeometry args={[0.32, 0.2, 0.02]} /><meshStandardMaterial color="#c2410c" roughness={0.6} side={THREE.DoubleSide} /></mesh>
    {([0, Math.PI / 2, Math.PI, Math.PI * 1.5] as const).map((a, i) => <mesh key={i} position={[Math.cos(a) * 0.86, 2.0, Math.sin(a) * 0.86]} rotation={[0, -a, 0]}><boxGeometry args={[0.14, 0.7, 0.05]} /><meshStandardMaterial color="#241a10" /></mesh>)}
  </group>;

  if (assetKey === "castle_keep") return <group>
    <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[3.4, 4.4, 3.4]} /><meshStandardMaterial color={t("#8f8271")} roughness={0.9} /></mesh>
    {([1.2, 2.4, 3.6] as const).map((y) => <mesh key={y} position={[0, y, 1.71]}><boxGeometry args={[3.4, 0.05, 0.02]} /><meshStandardMaterial color="#6f6355" /></mesh>)}
    {([-1.3, -0.65, 0, 0.65, 1.3] as const).flatMap((x) => ([-1.7, 1.7] as const).map((z) => <mesh key={`m${x}-${z}`} position={[x, 4.65, z]} castShadow><boxGeometry args={[0.5, 0.5, 0.4]} /><meshStandardMaterial color={t("#8f8271")} /></mesh>))}
    {([-1.3, -0.65, 0, 0.65, 1.3] as const).flatMap((z) => ([-1.7, 1.7] as const).map((x) => <mesh key={`n${x}-${z}`} position={[x, 4.65, z]} castShadow><boxGeometry args={[0.4, 0.5, 0.5]} /><meshStandardMaterial color={t("#8f8271")} /></mesh>))}
    {([[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]] as const).map(([x, z], i) => <group key={i} position={[x, 0, z]}><mesh position={[0, 2.6, 0]} castShadow><cylinderGeometry args={[0.4, 0.45, 5.2, 8]} /><meshStandardMaterial color={t("#8f8271")} /></mesh><mesh position={[0, 5.6, 0]} castShadow><coneGeometry args={[0.55, 1.0, 8]} /><meshStandardMaterial color="#26324f" /></mesh></group>)}
    <mesh position={[0, 1.1, 1.72]}><boxGeometry args={[1.0, 2.0, 0.15]} /><meshStandardMaterial color="#3a281a" roughness={0.8} /></mesh>
    <mesh position={[0, 2.0, 1.75]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.72, 0.72, 0.12]} /><meshStandardMaterial color="#3a281a" /></mesh>
    {([-1, 1] as const).map((x) => <mesh key={x} position={[x, 3.0, 1.72]}><boxGeometry args={[0.3, 0.7, 0.06]} /><meshStandardMaterial color="#241a10" /></mesh>)}
  </group>;

  if (assetKey === "castle_banner") return <group>
    <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, 2.6, 8]} /><meshStandardMaterial color="#6b5836" metalness={0.2} roughness={0.6} /></mesh>
    <mesh position={[0, 2.4, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 0.9, 6]} /><meshStandardMaterial color="#6b5836" /></mesh>
    <mesh position={[0, 1.7, 0]}><boxGeometry args={[0.8, 1.35, 0.04]} /><meshStandardMaterial color={t("#1f3352")} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    {([2.32, 1.05] as const).map((y) => <mesh key={y} position={[0, y, 0.03]}><boxGeometry args={[0.8, 0.08, 0.02]} /><meshStandardMaterial color="#caa250" metalness={0.4} roughness={0.45} /></mesh>)}
    <mesh position={[0, 0.95, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.4, 0.4, 0.04]} /><meshStandardMaterial color={t("#1f3352")} roughness={0.7} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 1.7, 0.04]}><octahedronGeometry args={[0.16, 0]} /><meshStandardMaterial color="#e6b955" metalness={0.5} roughness={0.4} /></mesh>
  </group>;

  if (assetKey === "drawbridge") return <DrawbridgeMesh tint={tint} />;

  if (assetKey === "torch") return <group>
    <mesh position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.08, 0.1, 1.6, 8]} /><meshStandardMaterial color={t("#6b4a2a")} roughness={0.9} /></mesh>
    <mesh position={[0, 1.66, 0]} castShadow><cylinderGeometry args={[0.2, 0.12, 0.3, 10]} /><meshStandardMaterial color="#4a4038" metalness={0.3} roughness={0.6} /></mesh>
    <mesh position={[0, 1.98, 0]}><coneGeometry args={[0.16, 0.5, 8]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.1} /></mesh>
    <mesh position={[0, 2.1, 0]}><coneGeometry args={[0.09, 0.34, 8]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={1.5} /></mesh>
    <pointLight position={[0, 2.05, 0]} color="#ffb347" intensity={1.3} distance={6.5} />
  </group>;

  if (assetKey === "chest") return <group>
    <mesh position={[0, 0.3, 0]} castShadow><boxGeometry args={[0.9, 0.55, 0.6]} /><meshStandardMaterial color={t("#8a5a34")} roughness={0.85} /></mesh>
    <mesh position={[0, 0.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.3, 0.3, 0.9, 12, 1, false, 0, Math.PI]} /><meshStandardMaterial color={t("#7a4d2c")} roughness={0.85} /></mesh>
    {([-0.3, 0.3] as const).map((x) => <mesh key={x} position={[x, 0.45, 0]}><boxGeometry args={[0.08, 0.78, 0.62]} /><meshStandardMaterial color="#caa250" metalness={0.5} roughness={0.4} /></mesh>)}
    <mesh position={[0, 0.4, 0.31]}><boxGeometry args={[0.16, 0.2, 0.06]} /><meshStandardMaterial color="#e6b955" metalness={0.6} roughness={0.35} /></mesh>
    {([["#ef4444", -0.15, 0.72, 0.1], ["#38bdf8", 0.12, 0.72, -0.05], ["#facc15", 0, 0.75, 0.15]] as const).map(([c, x, y, z], i) => <mesh key={i} position={[x, y, z]}><octahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} /></mesh>)}
  </group>;

  if (assetKey === "well") return <group>
    <mesh position={[0, 0.4, 0]} castShadow><cylinderGeometry args={[0.7, 0.8, 0.8, 16]} /><meshStandardMaterial color={t("#9a8d7c")} roughness={0.9} /></mesh>
    <mesh position={[0, 0.79, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.55, 16]} /><meshStandardMaterial color="#1d3a4a" roughness={0.2} metalness={0.2} /></mesh>
    {([-0.65, 0.65] as const).map((x) => <mesh key={x} position={[x, 1.4, 0]} castShadow><boxGeometry args={[0.12, 1.4, 0.12]} /><meshStandardMaterial color="#6b4a2a" roughness={0.9} /></mesh>)}
    <mesh position={[0, 2.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.95, 0.6, 4]} /><meshStandardMaterial color="#7a4d2c" roughness={0.8} /></mesh>
    <mesh position={[0, 1.85, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.05, 0.05, 1.3, 8]} /><meshStandardMaterial color="#5f3f22" /></mesh>
    <mesh position={[0.2, 1.42, 0]}><cylinderGeometry args={[0.14, 0.12, 0.24, 10]} /><meshStandardMaterial color="#6b4a2a" /></mesh>
  </group>;

  if (assetKey === "pine_tree") return <group>
    <mesh position={[0, 0.95, 0]} castShadow><cylinderGeometry args={[0.16, 0.28, 1.9, 8]} /><meshStandardMaterial color="#5b3a1e" roughness={0.9} /></mesh>
    {([[2.05, 1.15, "#2f6d3f"], [2.75, 0.94, "#357a46"], [3.35, 0.74, "#3c854c"], [3.9, 0.54, "#43904f"]] as const).map(([y, r, c], i) => <mesh key={i} position={[0, y, 0]} castShadow><coneGeometry args={[r, 1.35, 10]} /><meshStandardMaterial color={t(c)} roughness={0.95} /></mesh>)}
    <mesh position={[0, 4.45, 0]} castShadow><coneGeometry args={[0.26, 0.7, 8]} /><meshStandardMaterial color={t("#47954f")} roughness={0.9} /></mesh>
  </group>;

  // broadleaf tree — tapered trunk, a couple of branch stubs and a layered,
  // multi-tone canopy so it reads fuller and more organic than two spheres.
  const canopy = [
    [0, 3.05, 0, 1.05, "#3f8f3a"], [-0.72, 2.72, 0.24, 0.82, "#4cae4f"], [0.76, 2.78, -0.16, 0.86, "#57b85a"],
    [0.16, 3.55, 0.1, 0.72, "#379a44"], [-0.36, 3.2, -0.4, 0.66, "#4aa64d"], [0.42, 3.22, 0.46, 0.62, "#42933f"],
  ] as const;
  return <group>
    <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.15, 0.33, 2.3, 8]} /><meshStandardMaterial color="#74431f" roughness={0.9} /></mesh>
    <mesh position={[0.28, 2.0, 0]} rotation={[0, 0, -0.6]} castShadow><cylinderGeometry args={[0.06, 0.11, 0.85, 6]} /><meshStandardMaterial color="#6f3f1c" roughness={0.9} /></mesh>
    <mesh position={[-0.24, 2.2, 0.06]} rotation={[0, 0, 0.7]} castShadow><cylinderGeometry args={[0.05, 0.1, 0.72, 6]} /><meshStandardMaterial color="#6b3d1c" roughness={0.9} /></mesh>
    {canopy.map(([x, y, z, r, c], i) => <mesh key={i} position={[x, y, z]} castShadow><sphereGeometry args={[r, 14, 12]} /><meshStandardMaterial color={t(c)} roughness={0.94} /></mesh>)}
  </group>;
}

// Size comes from the item's own footprint now, not a fixed per-category number,
// so a 16 m AFL oval towers over a 4 m gum-tree cubby. Models are authored to
// span ~4.6 world units at scale 1 and fill ~92% of the smaller footprint edge.
// Per-animal wander behaviour. radius is how far (world units) it strays from
// where it was placed — small, so a fenced paddock keeps it in. hop gives a
// bouncy gait; otherwise it walks with a subtle bob.
type Gait = { speed: number; radius: number; hop?: boolean };
const ANIMAL_GAITS: Record<string, Gait> = {
  kangaroo: { speed: 0.9, radius: 1.7, hop: true },
  emu: { speed: 0.75, radius: 1.7 },
  wombat: { speed: 0.34, radius: 1.2 },
  echidna: { speed: 0.3, radius: 1.0 },
  cockatoo: { speed: 0, radius: 0 },
};

function AnimalRoamer({ gait, children }: { gait: Gait; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const reducedMotion = useRef(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { reducedMotion.current = query.matches; };
    update(); query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const s = useRef({ px: 0, pz: 0, tx: 0, tz: 0, yaw: 0, pause: 1.2, clock: 0, moving: false });
  // Seed each animal with a random phase after mount (random is client-only, so
  // it stays out of render) so they don't all pause and step in lockstep.
  useEffect(() => {
    s.current.pause = 0.4 + Math.random() * 2.4;
    s.current.clock = Math.random() * 10;
  }, []);
  useFrame((_, deltaRaw) => {
    const g = ref.current;
    if (!g || reducedMotion.current) return;
    const delta = Math.min(deltaRaw, 0.05);
    const st = s.current;
    st.clock += delta;

    // Perch animals (radius 0) just bob in place.
    if (gait.radius <= 0.05) {
      g.position.y = Math.abs(Math.sin(st.clock * 2.6)) * 0.05;
      return;
    }

    if (st.moving) {
      const dx = st.tx - st.px;
      const dz = st.tz - st.pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        st.moving = false;
        st.pause = 0.9 + Math.random() * 2.8;
      } else {
        const nx = dx / dist;
        const nz = dz / dist;
        const step = Math.min(gait.speed * delta, dist);
        st.px += nx * step;
        st.pz += nz * step;
        // Smoothly turn to face travel direction.
        const targetYaw = Math.atan2(nx, nz);
        let dy = targetYaw - st.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        st.yaw += dy * Math.min(1, delta * 6);
        g.position.x = st.px;
        g.position.z = st.pz;
        g.rotation.y = st.yaw;
        g.position.y = gait.hop
          ? Math.abs(Math.sin(st.clock * 6)) * 0.16
          : Math.sin(st.clock * 9) * 0.02;
      }
    } else {
      st.pause -= delta;
      g.position.y = Math.sin(st.clock * 2) * 0.015;
      if (st.pause <= 0) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.4 + Math.random() * gait.radius;
        st.tx = Math.cos(a) * r;
        st.tz = Math.sin(a) * r;
        st.moving = true;
      }
    }
  });
  return <group ref={ref}>{children}</group>;
}

// A drawbridge: stone abutment, chain posts and a plank deck that hinges at the
// near end. Pass deckRef to animate the deck (raise/lower).
function DrawbridgeMesh({ tint, deckRef }: { tint?: string; deckRef?: React.RefObject<THREE.Group | null> }) {
  const wood = tint ?? "#8a5a34";
  return (
    <group>
      <mesh position={[0, 0.35, -0.2]} castShadow><boxGeometry args={[2.2, 0.7, 0.7]} /><meshStandardMaterial color="#8a8378" roughness={0.9} /></mesh>
      {([-0.95, 0.95] as const).map((x) => <mesh key={x} position={[x, 1.5, -0.35]} castShadow><boxGeometry args={[0.22, 2.8, 0.22]} /><meshStandardMaterial color="#6f6355" roughness={0.9} /></mesh>)}
      <group ref={deckRef} position={[0, 0.62, 0.05]}>
        <mesh position={[0, 0, 1.7]} castShadow><boxGeometry args={[1.8, 0.16, 3.4]} /><meshStandardMaterial color={wood} roughness={0.9} /></mesh>
        {([-1.2, -0.6, 0, 0.6, 1.2] as const).map((z) => <mesh key={z} position={[0, 0.09, 1.7 + z]}><boxGeometry args={[1.8, 0.02, 0.05]} /><meshStandardMaterial color="#5f3f22" /></mesh>)}
        {([-0.6, 0.6] as const).map((x) => <mesh key={x} position={[x, 0.1, 1.7]}><boxGeometry args={[0.12, 0.05, 3.3]} /><meshStandardMaterial color="#6b4a2a" /></mesh>)}

      </group>
      <DrawbridgeChains deckRef={deckRef}/>
    </group>
  );
}

// Interactive drawbridge: tap to raise/lower; the deck damps to its target angle
// (snaps instantly under reduced motion).
function Drawbridge({ state, tint, onToggle }: { state?: "up" | "down"; tint?: string; onToggle?: () => void }) {
  const deckRef = useRef<THREE.Group>(null);
  const reduced = usePrefersReducedMotion();
  const up = state === "up";
  useFrame((_, delta) => {
    const g = deckRef.current;
    if (!g) return;
    const target = up ? -Math.PI * 0.46 : 0;
    g.rotation.x = reduced ? target : THREE.MathUtils.damp(g.rotation.x, target, 5, Math.min(delta, 0.05));
  });
  return (
    <group
      onClick={onToggle ? (event) => { event.stopPropagation(); onToggle(); } : undefined}
      onPointerOver={onToggle ? () => { document.body.style.cursor = "pointer"; } : undefined}
      onPointerOut={onToggle ? () => { document.body.style.cursor = ""; } : undefined}
    >
      <DrawbridgeMesh tint={tint} deckRef={deckRef} />
    </group>
  );
}

export function PlacedWorldObject({ item, placement, items, neighbours = [], preview = false, animate = false, onToggle }: { item: EconomyItem; placement: CentralWorldPlacement; items: Map<string, EconomyItem>; neighbours?: CentralWorldPlacement[]; preview?: boolean; animate?: boolean; onToggle?: (placementId: string) => void }) {
  const groupRef = useRef<THREE.Group>(null);
  const tier = Number(item.metadata.tier ?? 1);
  const position = placementCentre(placement, item);
  const assetKey = typeof item.metadata.worldAssetKey === "string" ? item.metadata.worldAssetKey : "";
  const trainSupport = isTrainAsset(assetKey) ? trainTrackSupport(placement, neighbours, items) : null;
  const gait = animate && !preview && item.metadata.worldSceneryGroup === "animals" ? ANIMAL_GAITS[assetKey] : undefined;
  // In roam mode the drawbridge is interactive (tap to raise/lower); in edit mode
  // it's static so the build surface can pick it up.
  const interactiveBridge = assetKey === "drawbridge" && !preview && animate;

  // The item in hand is drawn solid, exactly as it will stand; its glowing footprint says whether it fits.

  return (
    <PlacementIdContext.Provider value={placement.placementId ?? null}>
    <group position={position} rotation={[0, (placement.rotation * Math.PI) / 180, 0]}>
      {RAIL_KEYS.has(assetKey) ? <group ref={groupRef}><NightLit>{(!isTrainAsset(assetKey) || (assetKey === "rail_train" && !trainSupport)) && <RailTrack asset={assetKey}/>} {preview && isTrainAsset(assetKey) && <ParkedTrain start={placement} placements={neighbours} items={items}/>}</NightLit></group> : CONNECTED_BOUNDARY_KEYS.has(assetKey) ? <group ref={groupRef}><SceneryFinish assetKey={assetKey}><ConnectedBoundary assetKey={assetKey} placement={placement} neighbours={neighbours}/></SceneryFinish></group> : interactiveBridge ? (
        <group ref={groupRef}><SizedWorldModel key={placement.buildingStyle ?? "castle"} item={item}>
          <SceneryFinish assetKey="drawbridge"><Drawbridge state={placement.state} tint={placement.tint} onToggle={onToggle && placement.placementId ? () => onToggle(placement.placementId as string) : undefined} /></SceneryFinish>
        </SizedWorldModel></group>
      ) : gait ? (
        <AnimalRoamer gait={gait}>
          <group ref={groupRef}><SizedWorldModel key={placement.buildingStyle ?? "castle"} item={item}>
            <NightLit enabled={!litByItself(assetKey)}><SceneryFinish assetKey={assetKey}><RewardPlotObject item={item} accent={item.accent || "#38bdf8"} tier={tier} tint={placement.tint} buildingStyle={placement.buildingStyle} /></SceneryFinish></NightLit>
          </SizedWorldModel></group>
        </AnimalRoamer>
      ) : (
        <group ref={groupRef}><SizedWorldModel key={placement.buildingStyle ?? "castle"} item={item}>
          <NightLit enabled={!litByItself(assetKey)}><SceneryFinish assetKey={assetKey}><RewardPlotObject item={item} accent={item.accent || "#38bdf8"} tier={tier} tint={placement.tint} buildingStyle={placement.buildingStyle} /></SceneryFinish></NightLit>
        </SizedWorldModel></group>
      )}
      {!preview && item.metadata.marketplaceCategory !== "world_basic" ? <Html center position={[0, getItemPresentation(item).height + .5, 0]} distanceFactor={18} zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}><div style={{ padding: "6px 10px", border: "1px solid rgba(255,232,185,.62)", borderRadius: 4, background: "rgba(28,33,30,.84)", color: "#fff8df", fontFamily: "ui-monospace,monospace", fontSize: 10, fontWeight: 900, letterSpacing: ".1em", whiteSpace: "nowrap" }}>{item.name.toUpperCase()}</div></Html> : null}
    </group>
    </PlacementIdContext.Provider>
  );
}

const FOOTPRINT_TONES = {
  fits: { fill: "#22c55e", edge: "#ecfdf3", opacity: 0.22 },
  blocked: { fill: "#ef4444", edge: "#fee2e2", opacity: 0.22 },
  selected: { fill: "#ffffff", edge: "#ffffff", opacity: 0.18 },
} as const;

const GROW_IN_SECONDS = 0.9;
/** Rises out of the ground when it first appears: the streets growing in once building is done. */
function GrowIn({ children, onGrown }: { children: ReactNode; onGrown?: () => void }) {
  const group = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  useFrame(({ clock }) => {
    const node = group.current;
    if (!node || start.current === -1) return;
    start.current ??= clock.elapsedTime;
    const t = reducedMotion ? 1 : Math.min(1, (clock.elapsedTime - start.current) / GROW_IN_SECONDS);
    const eased = 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
    node.scale.y = Math.max(0.001, eased);
    if (t >= 1) { node.scale.y = 1; start.current = -1; onGrown?.(); }
  });
  return <group ref={group} scale={[1, 0.001, 1]}>{children}</group>;
}

/** Moves its children smoothly to wherever they are drawn: a held item glides from square to square, spins when turned, and hovers as if carried. */
const GLIDE_RATE = 16;
const GLIDE_SNAP_METRES = 14;
const HOVER_HEIGHT = 0.28;
const HOVER_BOB = 0.07;
type GlideState = { x: number; z: number; turn: number; offsetX: number; offsetZ: number; offsetTurn: number };
function Glide({ x, z, rotation, children }: { x: number; z: number; rotation: number; children: React.ReactNode }) {
  const pivot = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const glide = useRef<GlideState | null>(null);
  useFrame(({ clock }, delta) => {
    if (!pivot.current || !back.current) return;
    const turn = (rotation * Math.PI) / 180;
    const state = glide.current ?? (glide.current = { x, z, turn, offsetX: 0, offsetZ: 0, offsetTurn: 0 });
    if (state.x !== x || state.z !== z) {
      state.offsetX += state.x - x;
      state.offsetZ += state.z - z;
      state.x = x;
      state.z = z;
      // A long jump (a teleport, the planner opening) moves straight there.
      if (Math.hypot(state.offsetX, state.offsetZ) > GLIDE_SNAP_METRES) { state.offsetX = 0; state.offsetZ = 0; }
    }
    if (state.turn !== turn) {
      // Spin the short way round from where it was showing.
      state.offsetTurn = Math.atan2(Math.sin(state.turn + state.offsetTurn - turn), Math.cos(state.turn + state.offsetTurn - turn));
      state.turn = turn;
    }
    const ease = Math.exp(-delta * GLIDE_RATE);
    state.offsetX *= ease;
    state.offsetZ *= ease;
    state.offsetTurn *= ease;
    // Turn about the item's own middle, then put it back where it is drawn.
    pivot.current.position.set(x + state.offsetX, HOVER_HEIGHT + HOVER_BOB * Math.sin(clock.elapsedTime * 3), z + state.offsetZ);
    pivot.current.rotation.y = state.offsetTurn;
    back.current.position.set(-x, 0, -z);
  });
  return <group ref={pivot}><group ref={back}>{children}</group></group>;
}

const LANDING_SECONDS = 0.45;
/** A newly placed item drops in with a little bounce and a ring of dust; everything else just stands there. */
function PlaceLanding({ placement, item, pop, children }: { placement: CentralWorldPlacement; item: EconomyItem; pop: boolean; children: React.ReactNode }) {
  const bounce = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const startedAt = useRef<number | null>(null);
  const done = useRef(!pop);
  const [x, , z] = placementCentre(placement, item);
  const radius = useMemo(() => {
    const cells = placementGroundCells(placement, item);
    const span = Math.max(...cells.map((cell) => cell.gridX)) - Math.min(...cells.map((cell) => cell.gridX)) + 1;
    const depth = Math.max(...cells.map((cell) => cell.gridZ)) - Math.min(...cells.map((cell) => cell.gridZ)) + 1;
    return (Math.max(span, depth) * CENTRAL_WORLD_GRID.cellSize) / 2;
  }, [placement, item]);
  useFrame(({ clock }) => {
    if (done.current || !bounce.current) return;
    startedAt.current ??= clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - startedAt.current) / LANDING_SECONDS);
    // Ease out with a small overshoot, a touch taller than wide while it lands.
    const back = 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
    const size = 0.6 + 0.4 * back;
    bounce.current.scale.set(size, size * (1 + 0.12 * Math.sin(t * Math.PI)), size);
    if (ring.current) {
      ring.current.scale.setScalar(radius * (0.7 + 0.9 * t));
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - t);
    }
    if (t === 1) {
      done.current = true;
      bounce.current.scale.set(1, 1, 1);
      if (ring.current) ring.current.visible = false;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <group ref={bounce}><group position={[-x, 0, -z]}>{children}</group></group>
      {pop ? (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]}>
          <ringGeometry args={[0.78, 1, 48]} />
          <meshBasicMaterial color="#fff6dc" transparent opacity={0.65} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}

/** The squares an item stands on: green when it fits, red when it doesn't, white when picked. */
export function BuildFootprint({ placement, item, tone }: { placement: CentralWorldPlacement; item: EconomyItem; tone: keyof typeof FOOTPRINT_TONES }) {
  const cells = placementGroundCells(placement, item);
  const xs = cells.map((cell) => cell.gridX), zs = cells.map((cell) => cell.gridZ);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const size = CENTRAL_WORLD_GRID.cellSize;
  const colours = FOOTPRINT_TONES[tone];
  return (
    <mesh position={[((minX + maxX) / 2) * size, 0.16, ((minZ + maxZ) / 2) * size]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <planeGeometry args={[(maxX - minX + 1) * size - 0.14, (maxZ - minZ + 1) * size - 0.14]} />
      <meshBasicMaterial color={colours.fill} transparent opacity={colours.opacity} depthWrite={false} />
      <Edges color={colours.edge} lineWidth={4} />
    </mesh>
  );
}

const FOOTPRINT_GLOW_FRAGMENT = `
uniform vec2 uHalf;
uniform float uPad;
uniform vec3 uColour;
varying vec2 vLocal;
void main() {
  float outside = length(max(abs(vLocal) - uHalf, 0.0));
  float glow = outside > 0.0 ? pow(1.0 - clamp(outside / uPad, 0.0, 1.0), 2.0) * 0.7 : 0.0;
  if (glow < 0.01) discard;
  gl_FragColor = vec4(uColour, glow);
}`;
const FOOTPRINT_GLOW_PAD = 0.9;

/** The item in hand stands on a glowing base (green fits, red doesn't) with an arrow showing the way it faces. */
function HeldItemBase({ placement, item, valid }: { placement: CentralWorldPlacement; item: EconomyItem; valid: boolean }) {
  const cells = placementGroundCells(placement, item);
  const xs = cells.map((cell) => cell.gridX), zs = cells.map((cell) => cell.gridZ);
  const size = CENTRAL_WORLD_GRID.cellSize;
  const width = (Math.max(...xs) - Math.min(...xs) + 1) * size, depth = (Math.max(...zs) - Math.min(...zs) + 1) * size;
  const centreX = ((Math.min(...xs) + Math.max(...xs)) / 2) * size, centreZ = ((Math.min(...zs) + Math.max(...zs)) / 2) * size;
  const colour = valid ? "#4ade80" : "#f87171";
  const uniforms = useMemo(() => ({ uHalf: { value: new THREE.Vector2(width / 2, depth / 2) }, uPad: { value: FOOTPRINT_GLOW_PAD }, uColour: { value: new THREE.Color(colour) } }), [width, depth, colour]);
  // Items face +Z before turning; the arrow sits just outside the footprint on that side.
  const turn = (placement.rotation * Math.PI) / 180;
  const reach = Math.abs(Math.sin(turn)) * (width / 2) + Math.abs(Math.cos(turn)) * (depth / 2) + 0.8;
  const arrow = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42); shape.lineTo(0.42, -0.1); shape.lineTo(0.16, -0.1); shape.lineTo(0.16, -0.38);
    shape.lineTo(-0.16, -0.38); shape.lineTo(-0.16, -0.1); shape.lineTo(-0.42, -0.1); shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  useEffect(() => () => arrow.dispose(), [arrow]);
  return (
    <group position={[centreX, 0.15, centreZ]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[width + FOOTPRINT_GLOW_PAD * 2, depth + FOOTPRINT_GLOW_PAD * 2]} />
        <shaderMaterial vertexShader={FADED_GRID_VERTEX} fragmentShader={FOOTPRINT_GLOW_FRAGMENT} uniforms={uniforms} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <group rotation={[0, turn, 0]}>
        <mesh geometry={arrow} position={[0, 0.03, reach]} rotation={[-Math.PI / 2, 0, Math.PI]} scale={1.7} renderOrder={3}>
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Squares around the build cursor where nothing can go, tinted red. */
function ReservedCellsOverlay({ cursor, cells, reservedCell }: { cursor: { gridX: number; gridZ: number }; cells: number; reservedCell: (gridX: number, gridZ: number) => boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const reserved = useMemo(() => {
    const out: Array<[number, number]> = [];
    const half = Math.floor(cells / 2);
    for (let dx = -half; dx <= half; dx++) for (let dz = -half; dz <= half; dz++) if (reservedCell(cursor.gridX + dx, cursor.gridZ + dz)) out.push([dx, dz]);
    return out;
  }, [cursor.gridX, cursor.gridZ, cells, reservedCell]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    reserved.forEach(([dx, dz], index) => mesh.setMatrixAt(index, matrix.makeTranslation(dx * CENTRAL_WORLD_GRID.cellSize, 0.03, dz * CENTRAL_WORLD_GRID.cellSize)));
    mesh.instanceMatrix.needsUpdate = true;
  }, [reserved]);
  if (!reserved.length) return null;
  return (
    <instancedMesh key={reserved.length} ref={ref} args={[undefined, undefined, reserved.length]} rotation={[0, 0, 0]}>
      <boxGeometry args={[CENTRAL_WORLD_GRID.cellSize - 0.12, 0.02, CENTRAL_WORLD_GRID.cellSize - 0.12]} />
      <meshBasicMaterial color="#ef4444" transparent opacity={0.38} depthWrite={false} />
    </instancedMesh>
  );
}

const FADED_GRID_VERTEX = `
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FADED_GRID_FRAGMENT = `
uniform float uCell;
uniform float uRadius;
uniform vec3 uColour;
varying vec2 vLocal;
void main() {
  // Squares are centred on grid points, so the lines sit half a square off.
  vec2 g = vLocal / uCell + 0.5;
  vec2 w = fwidth(g) * 1.25;
  // Distance (in squares) to the nearest line, softened over about a pixel.
  vec2 lines = 1.0 - smoothstep(vec2(0.0), w, 0.5 - abs(fract(g) - 0.5));
  float line = max(lines.x, lines.y);
  // Full strength near the item, gone by the edge of a soft circle.
  float fade = 1.0 - smoothstep(uRadius * 0.55, uRadius, length(vLocal));
  float alpha = line * fade * 0.85;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColour, alpha);
}`;

/** Grid lines in a soft circle round the cursor, fading out instead of covering the meadow. */
function FadedGrid({ size, radius }: { size: number; radius: number }) {
  const uniforms = useMemo(() => ({ uCell: { value: CENTRAL_WORLD_GRID.cellSize }, uRadius: { value: radius }, uColour: { value: new THREE.Color("#eafff3") } }), [radius]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial vertexShader={FADED_GRID_VERTEX} fragmentShader={FADED_GRID_FRAGMENT} uniforms={uniforms} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function BuildModeGrid({ cursor, cells: across, ring, reservedCell }: { cursor: { gridX: number; gridZ: number }; cells: number; ring: boolean; reservedCell?: (gridX: number, gridZ: number) => boolean }) {
  const [x, , z] = gridToWorld(cursor.gridX, cursor.gridZ);
  // Squares are centred on their grid point, so an odd count puts the lines on the squares' edges.
  const cells = across % 2 ? across : across + 1;
  const size = cells * CENTRAL_WORLD_GRID.cellSize;
  // The lines reach about three squares past the area round the cursor, then fade away.
  const radius = size / 2 + 3 * CENTRAL_WORLD_GRID.cellSize;
  return (
    <group position={[x, 0.115, z]}>
      <FadedGrid size={radius * 2} radius={radius} />
      {/* With something in hand its own footprint shows green or red, so the blocked squares around stay plain. */}
      {reservedCell && ring ? <ReservedCellsOverlay cursor={cursor} cells={cells} reservedCell={reservedCell} /> : null}
      {ring ? <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.72, 0.94, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} /></mesh> : null}
    </group>
  );
}

const GROUND_TILE_COLORS: Record<CentralWorldGroundType, string> = { path: "#a38a69", road: "#4b5563", stone: "#a8a29e", water: "#2f7fa6", track: "#3a3f4a" };

function GroundTile({ tile, preview = false, valid = true }: { tile: CentralWorldGroundTile; preview?: boolean; valid?: boolean }) {
  const isWater = tile.tileType === "water";
  const [x, , z] = gridToWorld(tile.gridX, tile.gridZ);
  const color = preview ? (valid ? GROUND_TILE_COLORS[tile.tileType] : "#ef4444") : GROUND_TILE_COLORS[tile.tileType];
  // Water sits a touch lower and reads wet (smooth + a little reflective) so a
  // painted moat looks like water, not a blue path.
  return <mesh position={[x, preview ? 0.18 : isWater ? 0.055 : 0.105, z]} receiveShadow><boxGeometry args={[CENTRAL_WORLD_GRID.cellSize + 0.04, preview ? 0.12 : 0.08, CENTRAL_WORLD_GRID.cellSize + 0.04]} /><meshStandardMaterial color={color} transparent={preview} opacity={preview ? 0.72 : 1} roughness={isWater ? 0.18 : 0.95} metalness={isWater ? 0.25 : 0} emissive={isWater ? "#123a4f" : "#000000"} emissiveIntensity={isWater ? 0.25 : 0} /></mesh>;
}

// Paths are now ordinary editable tiles; batch by material instead of adding
// a draw call for every square of the starter routes.
function GroundTileBatch({ tiles, tileType }: { tiles: CentralWorldGroundTile[]; tileType: CentralWorldGroundType }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const water = tileType === "water";
  useLayoutEffect(() => {
    if (!ref.current) return;
    const transform = new THREE.Object3D();
    tiles.forEach((tile, i) => {
      const [x, , z] = gridToWorld(tile.gridX, tile.gridZ);
      transform.position.set(x, water ? 0.055 : 0.105, z);
      transform.updateMatrix();
      ref.current!.setMatrixAt(i, transform.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [tiles, water]);
  return <instancedMesh ref={ref} args={[undefined, undefined, tiles.length]} receiveShadow><boxGeometry args={[CENTRAL_WORLD_GRID.cellSize, 0.08, CENTRAL_WORLD_GRID.cellSize]} /><meshStandardMaterial color={GROUND_TILE_COLORS[tileType]} roughness={water ? 0.18 : 0.95} metalness={water ? 0.25 : 0} /></instancedMesh>;
}

function PaintedGround({ tiles, night, dug, lakes }: { tiles: CentralWorldGroundTile[]; night: boolean; dug: boolean; lakes: readonly WaterOval[] }) {
  const batches = useMemo(() => (["stone"] as const).map(tileType => ({ tileType, tiles: tiles.filter(tile => tile.tileType === tileType) })), [tiles]);
  return <group><OrganicPaths tiles={tiles} /><RoadNetwork tiles={tiles} night={night} /><WorldWater tiles={tiles} dug={dug} lakes={lakes} /><RaceTrackTiles tiles={tiles} />{batches.filter(batch => batch.tiles.length).map(batch => <GroundTileBatch key={batch.tileType} {...batch} />)}</group>;
}

function MeadowGround() {
  const sourceTexture = useTexture("/images/central-world-grass-tile.png");
  const texture = useMemo(() => {
    const result = sourceTexture.clone();
    result.wrapS = THREE.RepeatWrapping;
    result.wrapT = THREE.RepeatWrapping;
    result.repeat.set(20 * CENTRAL_WORLD_CONFIG.meadow.radius / 135, 20 * CENTRAL_WORLD_CONFIG.meadow.radius / 135);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 4;
    result.needsUpdate = true;
    return result;
  }, [sourceTexture]);
  useEffect(() => () => texture.dispose(), [texture]);
  // Large enough that the ground always reaches the horizon panorama — no void
  // is ever visible around the Tower or the playable edge.
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[CENTRAL_WORLD_CONFIG.meadow.radius, 96]} /><meshStandardMaterial map={texture} bumpMap={texture} bumpScale={0.025} color="#edfacb" roughness={1} transparent depthWrite={false} onBeforeCompile={shader=>{
   shader.fragmentShader=shader.fragmentShader.replace("#include <common>", "#include <common>\n" + CENTRAL_MEADOW_SHADER_COMMON).replace("#include <map_fragment>",CENTRAL_MEADOW_MAP_FRAGMENT);
    shader.vertexShader="varying float meadowRadius;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nmeadowRadius=length(position.xy);");
    shader.fragmentShader="varying float meadowRadius;\n"+shader.fragmentShader.replace("#include <alphamap_fragment>",`#include <alphamap_fragment>\ndiffuseColor.a *= 1.0-smoothstep(${CENTRAL_WORLD_CONFIG.meadow.fadeStart.toFixed(1)},${CENTRAL_WORLD_CONFIG.meadow.radius.toFixed(1)},meadowRadius);`);
  }} /></mesh>;
}

function GrassTufts({ quality, groundTiles }: { quality: CentralWorldQuality; groundTiles: CentralWorldGroundTile[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const desiredCount = quality === "low" ? 85 : quality === "medium" ? 180 : 310;
  const transforms = useMemo(() => {
    const coveredCells = new Set(groundTiles.map((tile) => `${tile.gridX}:${tile.gridZ}`));
    return Array.from({ length: desiredCount }, (_, index) => {
    const x = ((index * 17.13) % 92) - 46;
    const z = ((index * 29.71) % 86) - 32;
    const nearPath = Math.abs(x - Math.sin(z * 0.16)) < 3.2;
    return { x: nearPath ? x + (x < 0 ? -3.8 : 3.8) : x, z, scale: 0.5 + ((index * 7) % 10) / 18 };
    }).filter((item) => !coveredCells.has(`${Math.round(item.x / CENTRAL_WORLD_GRID.cellSize)}:${Math.round(item.z / CENTRAL_WORLD_GRID.cellSize)}`));
  }, [desiredCount, groundTiles]);
  const count = transforms.length;
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const transform = new THREE.Object3D();
    transforms.forEach((item, index) => {
      transform.position.set(item.x, 0.24 * item.scale, item.z);
      transform.rotation.set(0, index * 1.7, index % 2 ? 0.08 : -0.08);
      transform.scale.setScalar(item.scale);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [transforms]);
  return <group><instancedMesh ref={meshRef} args={[undefined, undefined, count]}><planeGeometry args={[0.12, 0.72]} /><meshStandardMaterial color="#7d9c46" roughness={1} side={THREE.DoubleSide} /></instancedMesh></group>;
}

// Warm golden-sandstone / bronze tower palette. The scene's key light is a warm
// directional sun from the upper-left-front, so front/left faces read bright and
// right/back read shadowed for free — recesses use the darker tones below.
const T = {
  stone: "#cf9f52",       // main sunlit sandstone
  stoneMid: "#bd914e",    // mid faces
  stoneWarm: "#e3bd6f",   // projecting trim / edge highlights
  stoneHi: "#f1d492",     // brightest highlights (gable rims, finials)
  stoneDeep: "#6a4d2a",   // shadowed / recessed stone
  recess: "#1d1409",      // deep window + arch interior
  bronze: "#845827",
  bronzeLit: "#caa250",
  gold: "#e6b955",
  clockFace: "#e8dcc0",
  glass: "#eac274",       // warm window glow
  door: "#160e07",
};

// Respect the OS reduced-motion setting (client-only, so it stays out of render).
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  return reduced;
}

// One bevelled solid gives the arch a continuous face and a carved stone edge.
function PointedPanel({ w, h, d, color, emissive, ei = 0, roughness = 0.85, metalness = 0 }: { w: number; h: number; d: number; color: string; emissive?: string; ei?: number; roughness?: number; metalness?: number }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h);
    shape.lineTo(0, h + w / 2);
    shape.lineTo(-w / 2, h);
    shape.closePath();
    const result = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: Math.min(0.06, w * 0.035), bevelThickness: 0.035, bevelSegments: 1, steps: 1 });
    result.translate(0, 0, -d / 2);
    return result;
  }, [w, h, d]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={color} emissive={emissive ?? "#000000"} emissiveIntensity={ei} roughness={roughness} metalness={metalness} /></mesh>;
}

// Shallow staggered sandstone blocks: one draw call per storey, with real
// mortar gaps and restrained colour variation instead of a stretched texture.
function TowerMasonry({ width, height, base, columns, rows }: { width: number; height: number; base: number; columns: number; rows: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 4 * rows * (columns + 1);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    const blockWidth = width / columns;
    const course = height / rows;
    let index = 0;
    for (let face = 0; face < 4; face += 1) {
      const angle = face * Math.PI / 2;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col <= columns; col += 1) {
          const left = Math.max(-width / 2, -width / 2 + (col - (row % 2 ? 0.5 : 0)) * blockWidth);
          const right = Math.min(width / 2, -width / 2 + (col + 1 - (row % 2 ? 0.5 : 0)) * blockWidth);
          const x = (left + right) / 2;
          transform.position.set(x * Math.cos(angle) + (width / 2 + 0.018) * Math.sin(angle), base + (row + 0.5) * course, -x * Math.sin(angle) + (width / 2 + 0.018) * Math.cos(angle));
          transform.rotation.set(0, angle, 0);
          transform.scale.set(Math.max(0, right - left - 0.035), course - 0.035, 0.045);
          transform.updateMatrix();
          ref.current.setMatrixAt(index, transform.matrix);
          color.set(T.stone).multiplyScalar(0.91 + ((row * 17 + col * 7 + face * 11) % 9) * 0.014);
          ref.current.setColorAt(index++, color);
        }
      }
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [width, height, base, columns, rows]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} receiveShadow><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.91} /></instancedMesh>;
}

// A modular tapered gothic spire (square shaft + pyramid cap + gold finial),
// rotated 45° so a flat face reads cleanly from the front. Base at local y=0.
function Spire({ h, r, tone = T.stone, finial = true }: { h: number; r: number; tone?: string; finial?: boolean }) {
  const shaft = h * 0.44;
  const cap = h * 0.56;
  return (
    <group>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow><boxGeometry args={[r * 1.55, 0.3, r * 1.55]} /><meshStandardMaterial color={T.stoneWarm} roughness={0.82} /></mesh>
      <mesh position={[0, shaft, 0]} castShadow receiveShadow><boxGeometry args={[r * 1.4, 0.18, r * 1.4]} /><meshStandardMaterial color={T.stoneHi} roughness={0.78} /></mesh>
      <mesh castShadow receiveShadow position={[0, shaft / 2, 0]} rotation={[0, Math.PI / 4, 0]}><cylinderGeometry args={[r * 0.82, r, shaft, 4]} /><meshStandardMaterial color={tone} roughness={0.72} /></mesh>
      <mesh castShadow receiveShadow position={[0, shaft + cap / 2, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[r * 1.16, cap, 4]} /><meshStandardMaterial color={tone} roughness={0.64} /></mesh>
      {finial ? <mesh position={[0, shaft + cap + r * 0.4, 0]}><octahedronGeometry args={[r * 0.42, 0]} /><meshStandardMaterial color={T.bronzeLit} metalness={0.4} roughness={0.42} /></mesh> : null}
    </group>
  );
}

/** A gear's rim and teeth as one shape, so a turning gear is one draw instead of one per tooth. */
function gearGeometry(r: number, teeth: number) {
  const parts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r, r * 0.16, 8, 22)];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    parts.push(new THREE.BoxGeometry(r * 0.24, r * 0.3, r * 0.34).rotateZ(a).translate(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  return merged;
}

// A brass clock gear (rim + hub + teeth) in the XY plane.
function Gear({ r, teeth, tone = T.bronzeLit }: { r: number; teeth: number; tone?: string }) {
  const geometry = useMemo(() => gearGeometry(r, teeth), [r, teeth]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry}><meshStandardMaterial color={tone} metalness={0.72} roughness={0.34} /></mesh>
      <mesh><circleGeometry args={[r * 0.5, 18]} /><meshStandardMaterial color={T.bronze} metalness={0.6} roughness={0.42} /></mesh>
    </group>
  );
}

// A recessed pointed-arch window: stone surround, dark inset, warm glowing glass.
function GothicWindow({ w = 1.0, h = 3.0, glow = false }: { w?: number; h?: number; glow?: boolean }) {
  return (
    <group>
      <PointedPanel w={w + 0.5} h={h + 0.3} d={0.5} color={T.stoneWarm} />
      <group position={[0, 0.16, 0.2]}><PointedPanel w={w} h={h} d={0.4} color={T.recess} /></group>
      <group position={[0, 0.3, 0.32]}><PointedPanel w={w * 0.64} h={h * 0.82} d={0.2} color={T.glass} emissive={T.glass} ei={glow ? 0.5 : 0.16} /></group>
      <mesh position={[0, h * 0.47, 0.46]} castShadow><boxGeometry args={[0.065, h * 0.83, 0.08]} /><meshStandardMaterial color={T.bronze} metalness={0.45} roughness={0.5} /></mesh>
      <mesh position={[0, h * 0.48, 0.46]} castShadow><boxGeometry args={[w * 0.65, 0.065, 0.08]} /><meshStandardMaterial color={T.bronze} metalness={0.45} roughness={0.5} /></mesh>
      <mesh position={[0, 0.06, 0.28]} castShadow receiveShadow><boxGeometry args={[w + 0.65, 0.18, 0.7]} /><meshStandardMaterial color={T.stoneHi} roughness={0.8} /></mesh>
    </group>
  );
}

// The hero clock: a stone gable with a trefoil finial, a thick stone + bronze
// surround, a cream face, exposed turning brass gears and dimensional hands.
// Gear/hand motion is gated by `animate` (off on low quality / reduced motion).
function TowerClock({ animate }: { animate: boolean }) {
  const gearA = useRef<THREE.Group>(null);
  const gearB = useRef<THREE.Group>(null);
  const gearC = useRef<THREE.Group>(null);
  const minute = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!animate) return;
    const d = Math.min(delta, 0.05);
    if (gearA.current) gearA.current.rotation.z += d * 0.22;
    if (gearB.current) gearB.current.rotation.z -= d * 0.34;
    if (gearC.current) gearC.current.rotation.z += d * 0.5;
    if (minute.current) minute.current.rotation.z -= d * 0.05;
  });
  return (
    <group>
      {/* pointed stone gable framing the clock */}
      <group position={[0, 0, -0.25]}><PointedPanel w={8.6} h={8.6} d={1.3} color={T.stoneMid} /></group>
      <group position={[0, 0.25, 0.4]}><PointedPanel w={7.3} h={8.0} d={0.6} color={T.stoneWarm} /></group>
      {/* trefoil ornament at the gable apex */}
      {([[-0.55, 12.5], [0.55, 12.5], [0, 13.05]] as const).map(([x, y], i) => <mesh key={i} position={[x, y, 0.7]}><torusGeometry args={[0.34, 0.12, 8, 16]} /><meshStandardMaterial color={T.bronzeLit} metalness={0.4} roughness={0.4} /></mesh>)}
      {/* clock assembly */}
      <group position={[0, 5.5, 0.8]}>
        <mesh><torusGeometry args={[3.5, 0.55, 14, 40]} /><meshStandardMaterial color={T.stoneHi} roughness={0.68} /></mesh>
        <mesh position={[0, 0, 0.12]}><torusGeometry args={[3.05, 0.26, 12, 40]} /><meshStandardMaterial color={T.bronze} metalness={0.72} roughness={0.34} /></mesh>
        <mesh position={[0, 0, 0.02]}><circleGeometry args={[3.0, 48]} /><meshStandardMaterial color={T.clockFace} roughness={0.58} /></mesh>
        <mesh position={[0, 0, 0.11]}><torusGeometry args={[2.91, 0.035, 6, 64]} /><meshStandardMaterial color={T.gold} metalness={0.75} roughness={0.28} /></mesh>
        <mesh position={[0, 0, 0.06]}><circleGeometry args={[1.92, 48]} /><meshStandardMaterial color="#56432d" metalness={0.3} roughness={0.65} /></mesh>
        <mesh position={[0, 0, 0.1]}><torusGeometry args={[1.94, 0.045, 6, 48]} /><meshStandardMaterial color={T.bronzeLit} metalness={0.75} roughness={0.3} /></mesh>
        {/* hour ticks */}
        {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 2.62, Math.cos(a) * 2.62, 0.12]} rotation={[0, 0, -a]}><boxGeometry args={[0.12, 0.46, 0.06]} /><meshStandardMaterial color={T.bronze} metalness={0.5} roughness={0.4} /></mesh>; })}
        {/* exposed gear train (lower centre, like the reference) */}
        <group ref={gearA} position={[-0.7, -0.55, 0.16]} userData={KEEP_LIVE}><Gear r={1.15} teeth={12} /></group>
        <group ref={gearB} position={[0.95, -0.05, 0.2]} userData={KEEP_LIVE}><Gear r={0.72} teeth={9} /></group>
        <group ref={gearC} position={[0.15, 1.0, 0.16]} userData={KEEP_LIVE}><Gear r={0.5} teeth={8} /></group>
        {/* dimensional hands */}
        <group ref={minute} position={[0, 0, 0.34]} userData={KEEP_LIVE}><mesh position={[0, 1.05, 0]}><boxGeometry args={[0.13, 2.3, 0.09]} /><meshStandardMaterial color={T.stoneHi} metalness={0.5} roughness={0.32} /></mesh></group>
        <mesh position={[0.62, 0.42, 0.4]} rotation={[0, 0, -0.95]}><boxGeometry args={[0.15, 1.5, 0.09]} /><meshStandardMaterial color={T.stoneHi} metalness={0.5} roughness={0.32} /></mesh>
        <mesh position={[0, 0, 0.46]}><sphereGeometry args={[0.2, 12, 12]} /><meshStandardMaterial color={T.gold} metalness={0.5} roughness={0.4} /></mesh>
      </group>
    </group>
  );
}

export function PlaceholderKnowledgeTower({ active, onEnter, quality = "medium" }: { active: boolean; onEnter?: () => void; quality?: CentralWorldQuality }) {
  const reduced = usePrefersReducedMotion();
  const detail = quality !== "low";
  const animate = quality !== "low" && !reduced;
  const doorEmissive = active ? "#f0b862" : "#3a2410";
  const doorGlow = active ? 0.18 : 0.03;
  const corners: Array<[number, number]> = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const bodyTopY = 28.6;
  const upperTopY = 40.2;
  return (
    <group position={CENTRAL_WORLD_CONFIG.towerPosition} onClick={(event) => { if (!onEnter) return; event.stopPropagation(); onEnter(); }} onPointerOver={() => { if (onEnter) document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      {/* The still stonework bakes into a few draw calls; the clock and door stay live. */}
      <MergeStatic version={quality}>
      {/* ---- stepped stone base / apron, blending into the hill ---- */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[15, 1, 14]} /><meshStandardMaterial color={T.stoneDeep} roughness={0.9} /></mesh>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow><boxGeometry args={[12.5, 1, 12]} /><meshStandardMaterial color={T.stoneMid} roughness={0.86} /></mesh>
      <mesh position={[0, 2.1, 0]} castShadow receiveShadow><boxGeometry args={[10.5, 1, 10]} /><meshStandardMaterial color={T.stone} roughness={0.84} /></mesh>

      {/* ---- slim central body (tall, faintly tapered) ---- */}
      <mesh position={[0, 15.6, 0]} castShadow receiveShadow><boxGeometry args={[7.4, 26, 7.4]} /><meshStandardMaterial color={T.stone} roughness={0.82} /></mesh>
      {detail ? <TowerMasonry width={7.4} height={26} base={2.6} columns={4} rows={26} /> : null}
      {/* corner buttress ribs full height */}
      {corners.map(([sx, sz], i) => <mesh key={`br${i}`} position={[sx * 3.55, 15.1, sz * 3.55]} castShadow receiveShadow><boxGeometry args={[1.2, 27, 1.2]} /><meshStandardMaterial color={T.stoneMid} roughness={0.82} /></mesh>)}
      {/* vertical pilaster ribbing on the faces for carved depth */}
      {detail ? ([-3.0, 3.0] as const).map((x) => <mesh key={`pf${x}`} position={[x, 14.6, 3.78]} castShadow receiveShadow><boxGeometry args={[0.7, 24, 0.55]} /><meshStandardMaterial color={T.stoneWarm} roughness={0.78} /></mesh>) : null}
      {detail ? ([-1, 1] as const).map((s) => <mesh key={`ps${s}`} position={[s * 3.78, 14.6, 0]} castShadow receiveShadow><boxGeometry args={[0.55, 24, 0.7]} /><meshStandardMaterial color={T.stoneMid} roughness={0.8} /></mesh>) : null}
      {/* cornice band over the lower body */}
      <mesh position={[0, bodyTopY + 0.3, 0]} castShadow receiveShadow><boxGeometry args={[8.4, 1.2, 8.4]} /><meshStandardMaterial color={T.stoneWarm} roughness={0.76} /></mesh>

      {detail ? [28.1, 29.65, 39.7].map((y, i) => <mesh key={`moulding-${y}`} position={[0, y, 0]} castShadow receiveShadow><boxGeometry args={[i === 2 ? 6.5 : 8.0, 0.18, i === 2 ? 6.5 : 8.0]} /><meshStandardMaterial color={T.bronze} roughness={0.72} /></mesh>) : null}

      {/* ---- upper transition body ---- */}
      <mesh position={[0, 34.4, 0]} castShadow receiveShadow><boxGeometry args={[6.0, 11, 6.0]} /><meshStandardMaterial color={T.stone} roughness={0.8} /></mesh>
      {detail ? <TowerMasonry width={6} height={10.4} base={28.9} columns={3} rows={11} /> : null}
      <mesh position={[0, upperTopY, 0]} castShadow receiveShadow><boxGeometry args={[6.8, 1, 6.8]} /><meshStandardMaterial color={T.stoneWarm} roughness={0.76} /></mesh>

      {/* ---- hero clock + gable on the front ---- */}
      <group position={[0, 16.5, 3.72]}><TowerClock animate={animate} /></group>

      {/* ---- recessed gothic windows ---- */}
      {([-1, 1] as const).map((s) => <group key={`sw${s}`} position={[s * 3.73, 11, 0]} rotation={[0, s * Math.PI / 2, 0]}><GothicWindow w={1.05} h={4.4} /></group>)}
      {detail ? ([-1, 1] as const).map((s) => <group key={`sw2${s}`} position={[s * 3.73, 19.5, 0]} rotation={[0, s * Math.PI / 2, 0]}><GothicWindow w={0.95} h={3.6} glow /></group>) : null}
      {([-1, 1] as const).map((s) => <group key={`uw${s}`} position={[s * 3.02, 31.5, 0]} rotation={[0, s * Math.PI / 2, 0]}><GothicWindow w={0.85} h={3.0} glow /></group>)}
      {detail ? <group position={[0, 31.5, 3.02]}><GothicWindow w={0.9} h={3.2} /></group> : null}

      {/* ---- monumental layered pointed-arch entrance ---- */}
      <group position={[0, 2.6, 3.72]}>
        <group position={[0, 0, 0]}><PointedPanel w={6.2} h={9.5} d={1.0} color={T.stoneWarm} /></group>
        <group position={[0, 0.4, 0.5]}><PointedPanel w={5.0} h={8.8} d={0.8} color={T.stoneMid} /></group>
        <group position={[0, 0.8, 0.95]}><PointedPanel w={4.0} h={8.0} d={0.6} color={T.stoneDeep} /></group>
        <group position={[0, 1.2, 1.3]}><PointedPanel w={3.2} h={7.2} d={0.5} color={T.recess} /></group>
        {/* dark door with gold knowledge emblem */}
        <group position={[0, 1.4, 1.55]} userData={KEEP_LIVE}><PointedPanel w={2.5} h={6.0} d={0.3} color={T.door} emissive={doorEmissive} ei={doorGlow} /></group>
        {detail ? [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((x) => <mesh key={`door-seam-${x}`} position={[x, 4.1, 1.75]}><boxGeometry args={[0.022, 5.2, 0.025]} /><meshStandardMaterial color="#574027" roughness={0.9} /></mesh>) : null}
        {detail ? [-1, 1].map((side) => <group key={`hinges-${side}`} position={[side * 0.82, 0, 1.76]}>{[2.2, 5.6].map((y) => <mesh key={y} position={[0, y, 0]} castShadow><boxGeometry args={[0.64, 0.14, 0.07]} /><meshStandardMaterial color={T.bronzeLit} metalness={0.7} roughness={0.38} /></mesh>)}</group>) : null}
        <group userData={KEEP_LIVE}>
          <mesh position={[0, 3.4, 1.85]} castShadow receiveShadow><torusGeometry args={[0.6, 0.14, 8, 20]} /><meshStandardMaterial color={T.gold} metalness={0.55} roughness={0.4} emissive="#7a5316" emissiveIntensity={active ? 0.6 : 0.15} /></mesh>
          <mesh position={[0, 3.4, 1.85]} castShadow receiveShadow><octahedronGeometry args={[0.32, 0]} /><meshStandardMaterial color={T.gold} metalness={0.55} roughness={0.38} emissive="#7a5316" emissiveIntensity={active ? 0.6 : 0.15} /></mesh>
          {/* keystone lantern above the arch */}
          <mesh position={[0, 9.6, 1.4]} castShadow receiveShadow><sphereGeometry args={[0.5, 16, 16]} /><meshStandardMaterial color={T.stoneHi} emissive="#f2c257" emissiveIntensity={active ? 0.95 : 0.4} /></mesh>
        </group>
        {/* mounted plaque */}
        <mesh position={[0, 11.2, 1.1]} castShadow receiveShadow><boxGeometry args={[6.0, 1.5, 0.4]} /><meshStandardMaterial color={T.bronzeLit} metalness={0.5} roughness={0.45} /></mesh>
        <mesh position={[0, 11.2, 1.31]} castShadow receiveShadow><boxGeometry args={[5.6, 1.1, 0.06]} /><meshStandardMaterial color="#2a1d12" roughness={0.7} /></mesh>
      </group>

      {/* entrance stairs sweeping down to the path */}
      {([[7.0, 4.4], [8.4, 5.4], [9.8, 6.5]] as const).map(([w, z], i) => <RoundedBox key={`st${i}`} args={[w, 0.6, 1.4]} radius={0.07} smoothness={1} position={[0, 2.1 - i * 0.55, z]} castShadow receiveShadow><meshStandardMaterial color={T.stoneMid} roughness={0.85} /></RoundedBox>)}
      {/* buttress spires flanking the doorway */}
      {([-1, 1] as const).map((s) => <group key={`ep${s}`} position={[s * 3.7, 2.6, 3.4]}><Spire h={6} r={0.7} tone={T.stoneMid} /></group>)}

      {/* ---- clustered pinnacles (lower cornice + base + upper cornice) ---- */}
      {corners.map(([sx, sz], i) => <group key={`lc${i}`} position={[sx * 3.4, bodyTopY, sz * 3.4]}><Spire h={7} r={0.78} /></group>)}
      {detail ? corners.map(([sx, sz], i) => <group key={`bc${i}`} position={[sx * 4.5, 2.6, sz * 4.5]}><Spire h={5} r={0.65} tone={T.stoneMid} /></group>) : null}
      {corners.map(([sx, sz], i) => <group key={`uc${i}`} position={[sx * 2.7, upperTopY, sz * 2.7]}><Spire h={6} r={0.72} /></group>)}

      {/* ---- crown: a bundle of tall spires, tallest at centre ---- */}
      <group position={[0, upperTopY, 0]}><Spire h={18} r={1.35} tone={T.stoneWarm} /></group>
      {corners.map(([sx, sz], i) => <group key={`cc${i}`} position={[sx * 2.0, upperTopY, sz * 2.0]}><Spire h={12} r={0.85} /></group>)}
      {detail ? ([[-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5]] as const).map(([x, z], i) => <group key={`cf${i}`} position={[x, upperTopY, z]}><Spire h={9} r={0.68} tone={T.stoneMid} /></group>) : null}

      {/* ---- landscaping so it doesn't look "placed on grass" ---- */}
      {detail ? ([[-6.5, 5, 0.35], [6.8, 4.5, -0.3], [-5.5, -5.5, 0.4], [6, -5, 0.3]] as const).map(([x, z, r], i) => <mesh key={`rk${i}`} position={[x, r * 0.7, z]} castShadow receiveShadow><dodecahedronGeometry args={[r, 0]} /><meshStandardMaterial color="#7c8792" roughness={0.9} flatShading /></mesh>) : null}
      {detail ? ([[-5.8, 4.2], [5.6, 4.8], [-6.2, -3.5], [5.2, -4.6]] as const).map(([x, z], i) => <group key={`sh${i}`} position={[x, 0, z]}>{[[0, 0.5, 0, 0.5], [-0.35, 0.4, 0.1, 0.36], [0.34, 0.42, -0.06, 0.38]].map(([dx, dy, dz, rr], j) => <mesh key={j} position={[dx, dy, dz]} castShadow receiveShadow><sphereGeometry args={[rr, 10, 8]} /><meshStandardMaterial color={j % 2 ? "#4d9b46" : "#3f8f3a"} roughness={0.95} /></mesh>)}</group>) : null}

      </MergeStatic>
      {/* The camera stays out of the body and upper storey (the baked stonework can't be tagged). */}
      <CameraObstacleBox position={[0, 15.6, 0]} size={[8.4, 28, 8.4]} />
      <CameraObstacleBox position={[0, 35.6, 0]} size={[6.8, 12, 6.8]} />

      {/* warm stone uplight so the sandstone reads golden */}
      <pointLight position={[0, 8, 13]} color="#ffcf85" intensity={(active ? 2.4 : 1.7) * (detail ? 1 : 0.7)} distance={40} />

      <Html center position={[0, 13.8, 5.12]} distanceFactor={22} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><div style={{ padding: "6px 12px", border: "none", background: "transparent", color: "#f4d79a", fontFamily: "ui-monospace, monospace", fontSize: 11, fontWeight: 900, letterSpacing: "0.18em", whiteSpace: "nowrap", borderRadius: 2 }}>TOWER OF KNOWLEDGE</div></Html>
    </group>
  );
}

function PlaceholderMyHome(props: React.ComponentProps<typeof ExplorerLodge>) {
  return <ExplorerLodge {...props} />;
}

export function CentralWorldEnvironment({ hubV2 = false, night = false, reservedCell, quality, entranceActive, homeActive, homePlacement = DEFAULT_HOME_PLACEMENT, placedCustomisations = [], groundTiles = [], itemsById = new Map(), buildPreview = null, groundPreview = null, editing = false, editCursor = { gridX: 0, gridZ: 0 }, buildGridCells = 16, justPlacedId = null, onEnterTower, onEnterHome, onToggleDrawbridge, streets = null, onStreetsGrown }: { /** Called once the streets have grown in. */ onStreetsGrown?: () => void; /** Smart streets (mockup): drawn instead of the square road tiles; `cover` squares clear the meadow decor. */ streets?: { node: ReactNode; cover: readonly CentralWorldGroundTile[]; /** Road squares the streets draw; any others still show as tiles. */ drawn: ReadonlySet<string> } | null; hubV2?: boolean; night?: boolean; reservedCell?: (gridX: number, gridZ: number) => boolean; quality: CentralWorldQuality; entranceActive: boolean; homeActive: boolean; homePlacement?: CentralWorldPlacement; placedCustomisations?: CentralWorldPlacement[]; groundTiles?: CentralWorldGroundTile[]; itemsById?: Map<string, EconomyItem>; buildPreview?: { placement: CentralWorldPlacement; item: EconomyItem; valid: boolean } | null; groundPreview?: { tile: CentralWorldGroundTile; valid: boolean; cells?: {gridX:number;gridZ:number;valid:boolean}[] } | null; editing?: boolean; editCursor?: { gridX: number; gridZ: number }; /** How many squares across the build grid shows round the cursor. */ buildGridCells?: number; /** The item just put down, which lands with a bounce. */ justPlacedId?: string | null; onEnterTower?: () => void; onEnterHome?: () => void; onToggleDrawbridge?: (placementId: string) => void }) {
  const reducedMotion = usePrefersReducedMotion();
  // Placed Swimming Lakes need their holes in the grass, like painted water.
  const lakes = useMemo(() => placedLakes(placedCustomisations, itemsById).map(lakeOval), [placedCustomisations, itemsById]);
  // One array per change of placements, so the scenery below doesn't rebuild on unrelated re-renders.
  const builds = useMemo(() => placedCustomisations.filter((p) => p.itemId !== CENTRAL_WORLD_HOME_KEY), [placedCustomisations]);
  const paintedTiles = useMemo(() => streets ? groundTiles.filter((t) => t.tileType !== "road" || !streets.drawn.has(`${t.gridX}:${t.gridZ}`)) : groundTiles, [streets, groundTiles]);
  const sceneryTiles = useMemo(() => streets ? [...groundTiles, ...streets.cover] : groundTiles, [streets, groundTiles]);
  return (
    <HubNightContext.Provider value={night}>
    <group>
      <Suspense fallback={null}>
        <CentralValleyPanorama quality={quality} night={night} />
      </Suspense>
      {hubV2 ? <NightLit><CentralWorldV2Scenery quality={quality} animate={quality !== "low" && !reducedMotion} placements={builds} groundTiles={sceneryTiles} itemsById={itemsById} /></NightLit> : <>
        <Suspense fallback={<mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[CENTRAL_WORLD_CONFIG.meadow.radius, 64]} /><meshStandardMaterial color="#718f42" roughness={1} /></mesh>}>
          <MeadowGround />
          <CentralMeadowRim />
        </Suspense>
        <GrassTufts quality={quality} groundTiles={groundTiles} />
      </>}
      <PaintedGround tiles={paintedTiles} night={night} dug={hubV2} lakes={lakes} />
      {streets ? <Suspense fallback={null}><GrowIn onGrown={onStreetsGrown}>{streets.node}</GrowIn></Suspense> : null}
      <NightLit><PlaceholderKnowledgeTower active={entranceActive} onEnter={editing || buildPreview ? undefined : onEnterTower} quality={quality} /></NightLit>
      <TowerShieldAtTower position={CENTRAL_WORLD_CONFIG.towerPosition} />
      {hubV2 ? <group position={[HUB_V2_HOME_CARPORT.x, 0, HUB_V2_HOME_CARPORT.z]}><PlacedCarport /></group> : null}
      {hubV2 ? <NightLit><ExplorerTreehouse position={HUB_V2_TREEHOUSE_ANCHORS.position} rotationY={0} active={homeActive} animate={!reducedMotion} onEnter={editing || buildPreview ? undefined : onEnterHome} /></NightLit> : <PlaceholderMyHome placement={buildPreview?.placement.itemId === CENTRAL_WORLD_HOME_KEY ? buildPreview.placement : homePlacement} preview={buildPreview?.placement.itemId === CENTRAL_WORLD_HOME_KEY} valid={buildPreview?.valid} quality={quality} active={homeActive} onEnter={editing || buildPreview ? undefined : onEnterHome} />}
      {/* The grid shows round what's in hand, or the brush or eraser; with empty hands the world stays clear. */}
      {buildPreview || groundPreview ? <BuildModeGrid cursor={editCursor} cells={buildGridCells} ring={!buildPreview} reservedCell={reservedCell} /> : null}
      <NightLit><WorldRailway placements={placedCustomisations} items={itemsById} editing={editing}/></NightLit>
      {builds.map((placement, index) => {
        const item = itemsById.get(placement.itemId);
        return item ? (
          <PlaceLanding key={placement.placementId ?? `${placement.itemId}-${index}`} placement={placement} item={item} pop={Boolean(justPlacedId) && placement.placementId === justPlacedId}>
            {/* Builds keep the follow camera out: walking behind a house never hides the explorer. */}
            <group userData={{ cameraObstacle: true }}>
              {/* Drawn as a few merged meshes once it's still, so a whole town stays quick on old iPads. */}
              <BakeWhenStill>
                <PlacedWorldObject item={item} placement={placement} items={itemsById} neighbours={placedCustomisations} animate={!editing} onToggle={onToggleDrawbridge} />
              </BakeWhenStill>
            </group>
          </PlaceLanding>
        ) : null;
      })}
      {buildPreview && buildPreview.placement.itemId !== CENTRAL_WORLD_HOME_KEY ? <>
        <HeldItemBase placement={buildPreview.placement} item={buildPreview.item} valid={buildPreview.valid} />
        <BuildFootprint placement={buildPreview.placement} item={buildPreview.item} tone={buildPreview.valid ? "fits" : "blocked"} />
        {/* The item in hand glides between squares; its footprint snaps to the square it will land on. */}
        <Glide x={placementCentre(buildPreview.placement, buildPreview.item)[0]} z={placementCentre(buildPreview.placement, buildPreview.item)[2]} rotation={buildPreview.placement.rotation}>
          <PlacedWorldObject item={buildPreview.item} placement={buildPreview.placement} items={itemsById} neighbours={placedCustomisations} preview />
        </Glide>
      </> : null}
      {groundPreview ? groundPreview.cells?.map(cell => <GroundTile key={cell.gridX+":"+cell.gridZ} tile={{...groundPreview.tile,...cell}} preview valid={cell.valid}/>) ?? <GroundTile tile={groundPreview.tile} preview valid={groundPreview.valid} /> : null}
    </group>
    </HubNightContext.Provider>
  );
}
