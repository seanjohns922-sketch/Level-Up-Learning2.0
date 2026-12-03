import { useEffect, useMemo } from "react";
import * as THREE from "three";

/** An unseen box the follow camera won't pass through (a stand-in for detailed or merged stonework). */
export function CameraObstacleBox({ position, size }: { position: [number, number, number]; size: [number, number, number] }) {
  return <mesh position={position} visible={false} userData={{ cameraObstacle: true }}><boxGeometry args={size} /></mesh>;
}

/** A building's footprint and height, standing on the ground at `y`. */
export type CameraColumn = { x: number; z: number; w: number; d: number; h: number; y?: number; ry?: number };

/**
 * Unseen boxes for the solid buildings of a world whose scenery is merged into a few big meshes
 * (a merged mesh's bounds would cover the whole town). Each box is tagged on its own, so the
 * follow camera stops in front of that building rather than passing into it. Never drawn.
 */
export function CameraObstacleColumns({ columns }: { columns: readonly CameraColumn[] }) {
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => () => unitBox.dispose(), [unitBox]);
  return (
    <group>
      {columns.map((column, index) => (
        <mesh
          key={index}
          geometry={unitBox}
          position={[column.x, (column.y ?? 0) + column.h / 2, column.z]}
          rotation={[0, column.ry ?? 0, 0]}
          scale={[column.w, column.h, column.d]}
          visible={false}
          userData={{ cameraObstacle: true }}
        />
      ))}
    </group>
  );
}
