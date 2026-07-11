import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

// Caine, the circus ringmaster — a floating grinning head with a tall
// two-prong belled jester hat, target-like eyes, a wide toothy grin, and two
// detached white-gloved hands that bob at his sides. No body/legs; he hovers.
// Recognizable-by-silhouette procedural stand-in for the series character.
export interface CaineProps {
  position?: [number, number, number];
  scale?: number;
}

const CREAM = "#f4ecda";
const HAT_BLUE = "#2f6fe0";
const HAT_MAGENTA = "#d63bb0";

function Eye({ x }: { x: number }) {
  // Concentric forward-facing discs → Caine's "target" eyes.
  return (
    <group position={[x, 0.16, 0.44]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.15, 0.15, 0.02, 24]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, -0.015, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.03, 24]} />
        <meshStandardMaterial color="#2a6bd8" />
      </mesh>
      <mesh position={[0, -0.03, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.04, 24]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
    </group>
  );
}

function Hand({ x }: { x: number }) {
  return (
    <group position={[x, 0, 0.2]}>
      <mesh castShadow scale={[1, 0.9, 0.9]}>
        <sphereGeometry args={[0.22, 20, 20]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* cuff */}
      <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.14, 0.05, 12, 24]} />
        <meshStandardMaterial color="#e8e8e8" />
      </mesh>
    </group>
  );
}

export default function Caine({ position = [0, 0, 0], scale = 1 }: CaineProps) {
  const head = useRef<Group>(null);
  const lHand = useRef<Group>(null);
  const rHand = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (head.current) head.current.position.y = 1.7 + Math.sin(t * 1.5) * 0.08;
    if (lHand.current) lHand.current.position.y = 1.15 + Math.sin(t * 1.5 + 0.6) * 0.12;
    if (rHand.current) rHand.current.position.y = 1.15 + Math.sin(t * 1.5 + 1.4) * 0.12;
  });

  return (
    <group position={position} scale={scale}>
      {/* floating head assembly */}
      <group ref={head} position={[0, 1.7, 0]}>
        {/* head */}
        <mesh castShadow scale={[1, 1.12, 0.92]}>
          <sphereGeometry args={[0.5, 32, 32]} />
          <meshStandardMaterial color={CREAM} />
        </mesh>
        <Eye x={-0.22} />
        <Eye x={0.22} />
        {/* wide dark grin */}
        <mesh position={[0, -0.16, 0.4]} scale={[1.35, 0.62, 0.4]}>
          <sphereGeometry args={[0.42, 24, 24]} />
          <meshStandardMaterial color="#3a1f24" />
        </mesh>
        {/* teeth */}
        {[-0.3, -0.1, 0.1, 0.3].map((tx) => (
          <mesh key={tx} position={[tx, -0.05, 0.5]}>
            <boxGeometry args={[0.14, 0.14, 0.06]} />
            <meshStandardMaterial color="#fbf7ec" />
          </mesh>
        ))}
        {/* hat band */}
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.42, 0.46, 0.16, 20]} />
          <meshStandardMaterial color="#241f2b" />
        </mesh>
        {/* left prong (blue) + bell */}
        <group position={[-0.24, 0.6, 0]} rotation={[0, 0, 0.5]}>
          <mesh castShadow position={[0, 0.5, 0]}>
            <coneGeometry args={[0.17, 1.05, 14]} />
            <meshStandardMaterial color={HAT_BLUE} />
          </mesh>
          <mesh position={[0, 1.06, 0]}>
            <sphereGeometry args={[0.1, 14, 14]} />
            <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
        {/* right prong (magenta) + bell */}
        <group position={[0.24, 0.6, 0]} rotation={[0, 0, -0.5]}>
          <mesh castShadow position={[0, 0.5, 0]}>
            <coneGeometry args={[0.17, 1.05, 14]} />
            <meshStandardMaterial color={HAT_MAGENTA} />
          </mesh>
          <mesh position={[0, 1.06, 0]}>
            <sphereGeometry args={[0.1, 14, 14]} />
            <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* detached floating gloves */}
      <group ref={lHand} position={[-0.95, 1.15, 0]}>
        <Hand x={0} />
      </group>
      <group ref={rHand} position={[0.95, 1.15, 0]}>
        <Hand x={0} />
      </group>
    </group>
  );
}
