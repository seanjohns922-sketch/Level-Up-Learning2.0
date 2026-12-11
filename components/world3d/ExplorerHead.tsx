"use client";

import { Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { AvatarOutfit, FaceType } from "@/components/avatar/StudentAvatar";
import { createDrawnFaceHead } from "@/lib/avatar/drawn-face-head";
import { chunkyHairGeometry } from "@/lib/avatar/chunky-hair-geometry";
import { ExplorerHeadAccessories } from "./ExplorerWearables";

type Outfit = Required<AvatarOutfit>;
export const EXPLORER_HEAD_MODEL = "/avatars/models/codemaster-premium.glb?v=wardrobe-hair-2";

/**
 * The explorer's head, in head space (face centre at y=1.12): the sculpted head wearing a drawn face,
 * chunky hair, then any hat and glasses. `faceSize` 1024 is for close-ups (outfit page, portraits).
 */
export function ExplorerHead({ avatar, faceSize = 512 }: { avatar: Outfit; faceSize?: 512 | 1024 }) {
  return <group name="explorer-head">
    <Suspense fallback={<PlainHead skin={avatar.skin} />}>
      <DrawnFaceHead skin={avatar.skin} face={avatar.face} brows={avatar.hairShade} faceSize={faceSize} />
    </Suspense>
    <ChunkyHair avatar={avatar} />
    <ExplorerHeadAccessories o={avatar} />
  </group>;
}

function DrawnFaceHead({ skin, face, brows, faceSize }: { skin: string; face: FaceType; brows: string; faceSize: 512 | 1024 }) {
  const { scene } = useGLTF(EXPLORER_HEAD_MODEL);
  const head = useMemo(
    () => createDrawnFaceHead(scene, { skin, face, brows }, faceSize),
    [scene, skin, face, brows, faceSize],
  );
  useEffect(() => head.dispose, [head]);
  return <primitive object={head.root} dispose={null} />;
}

/** Shown for the moment the head model is still loading: a plain head the same size. */
function PlainHead({ skin }: { skin: string }) {
  return <mesh position={[0, 1.12, -0.012]} scale={[0.36, 0.385, 0.325]}>
    <sphereGeometry args={[1, 24, 18]} />
    <meshStandardMaterial color={skin} roughness={0.88} />
  </mesh>;
}

function ChunkyHair({ avatar }: { avatar: Outfit }) {
  const geometry = chunkyHairGeometry(avatar.hairStyle, avatar.hat);
  const material = useMemo(() => {
    const colour = new THREE.Color(avatar.hair);
    // Soft satin, not plastic: a broad sheen and no clearcoat keep dark hair from shining like rubber.
    return new THREE.MeshPhysicalMaterial({
      color: colour.clone().multiplyScalar(1.1), roughness: 0.62, sheen: 0.4, sheenRoughness: 0.55,
      sheenColor: colour.clone().lerp(new THREE.Color("#ffffff"), 0.12).multiplyScalar(1.4), side: THREE.DoubleSide,
    });
  }, [avatar.hair]);
  useEffect(() => () => material.dispose(), [material]);
  if (!geometry) return null;
  // The geometry is shared by every explorer with this hairstyle, so it is never disposed here.
  return <mesh name="explorer-hair" geometry={geometry} material={material} castShadow dispose={null} />;
}

useGLTF.preload(EXPLORER_HEAD_MODEL);
