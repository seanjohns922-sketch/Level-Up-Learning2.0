"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ComponentProps } from "react";
import * as THREE from "three";
import { CAMERA_CLEARANCE, signOpacityNearCamera } from "@/lib/world3d/camera-clearance";

type HtmlProps = ComponentProps<typeof Html>;

/**
 * A sign floating in a 3D world (gate names, district nameplates). It always
 * sits beneath the screen controls (the HUD is z-index 18) and fades out as it
 * nears the top or sides of the screen, so a sign never covers the Current
 * Mission card or the XP bar, or hangs half cut off in a corner.
 *
 * A sign sized by distance (`distanceFactor`) grows as the camera nears it, so it
 * hides once the camera is closer than `hideWithin` metres (by default the shared
 * sign clearance) rather than filling the screen.
 */
export function WorldSignHtml({ position, children, zIndexRange = [5, 0], hideWithin, ...rest }: HtmlProps & { hideWithin?: number }) {
  const anchor = useRef<THREE.Group>(null);
  const fade = useRef<HTMLDivElement>(null);
  const shown = useRef(-1);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const near = hideWithin ?? (rest.distanceFactor ? CAMERA_CLEARANCE.sign : 0);
  useFrame(({ camera }) => {
    const div = fade.current;
    if (!anchor.current || !div) return;
    anchor.current.getWorldPosition(projected);
    const closeness = signOpacityNearCamera(projected.distanceTo(camera.position), near);
    projected.project(camera);
    const nearEdge = Math.max(Math.abs(projected.x), projected.y);
    // Rounded, and written only when it changes: the DOM is touched rarely, not every frame.
    const opacity = Math.round(closeness * (1 - THREE.MathUtils.smoothstep(nearEdge, 0.7, 0.9)) * 100) / 100;
    if (opacity === shown.current) return;
    shown.current = opacity;
    div.style.opacity = String(opacity);
    // Fully faded, it can't catch a tap meant for the world behind it.
    div.style.visibility = opacity > 0 ? "visible" : "hidden";
  });
  return (
    <group ref={anchor} position={position}>
      <Html zIndexRange={zIndexRange} {...rest}>
        <div ref={fade} style={{ transition: "opacity 160ms linear" }}>{children}</div>
      </Html>
    </group>
  );
}
