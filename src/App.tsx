import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

// Placeholder scene — proves the Vite + R3F + Cloudflare Pages pipeline
// works end to end. Real scenes live under src/scenes/ once game logic starts.
export default function App() {
  return (
    <Canvas camera={{ position: [4, 3, 6], fov: 50 }}>
      <color attach="background" args={["#0a0a12"]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 5]} intensity={1.2} />
      <mesh rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ff5a5f" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#222233" />
      </mesh>
      <OrbitControls />
    </Canvas>
  );
}
