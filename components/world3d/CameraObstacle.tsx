/** An unseen box the follow camera won't pass through (a stand-in for detailed or merged stonework). */
export function CameraObstacleBox({ position, size }: { position: [number, number, number]; size: [number, number, number] }) {
  return <mesh position={position} visible={false} userData={{ cameraObstacle: true }}><boxGeometry args={size} /></mesh>;
}
