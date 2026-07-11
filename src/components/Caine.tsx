import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

// Caine, the AI ringmaster — modeled on the actual character: his "head" is a
// floating pair of chattering dentures with two eyeballs hovering between the
// jaws, above a dapper little body in a navy tailcoat, white shirt, red
// bowtie, white gloves and black shoes. He hovers; his feet never touch the
// ground.

const NAVY = "#1d2a6e";
const NAVY_DARK = "#141c4d";
const GUM = "#c2455a";
const TOOTH = "#f7f3e8";

export interface CaineProps {
  position?: [number, number, number];
  scale?: number;
}

function JawArc({ flip = false }: { flip?: boolean }) {
  // A horseshoe of teeth hanging from (or standing on) a gum arc.
  const teeth = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = (-Math.PI / 2.6) + (i / (N - 1)) * (Math.PI / 1.3); // front arc
    const x = Math.sin(a) * 0.28;
    const z = Math.cos(a) * 0.28;
    teeth.push(
      <mesh key={i} position={[x, flip ? 0.09 : -0.09, z]} rotation={[0, a, 0]}>
        <boxGeometry args={[0.11, 0.15, 0.08]} />
        <meshStandardMaterial color={TOOTH} />
      </mesh>,
    );
  }
  return (
    <group>
      {/* gum arc */}
      <mesh rotation={[Math.PI / 2, 0, Math.PI / 2]}>
        <torusGeometry args={[0.28, 0.09, 10, 24, Math.PI]} />
        <meshStandardMaterial color={GUM} />
      </mesh>
      {/* back plate */}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[0.56, 0.12, 0.14]} />
        <meshStandardMaterial color={GUM} />
      </mesh>
      {teeth}
    </group>
  );
}

function Eye({ x }: { x: number }) {
  return (
    <group position={[x, 0, 0.12]}>
      <mesh>
        <sphereGeometry args={[0.115, 16, 16]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial color="#2a6bd8" />
      </mesh>
      <mesh position={[0, 0, 0.105]}>
        <sphereGeometry args={[0.028, 10, 10]} />
        <meshStandardMaterial color="#0a0a0a" />
      </mesh>
    </group>
  );
}

export default function Caine({ position = [0, 0, 0], scale = 1 }: CaineProps) {
  const root = useRef<Group>(null);
  const upperJaw = useRef<Group>(null);
  const lowerJaw = useRef<Group>(null);
  const eyes = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // hover
    if (root.current) root.current.position.y = 0.18 + Math.sin(t * 1.4) * 0.08;
    // denture chatter
    const open = (Math.sin(t * 5.2) + 1) * 0.5 * 0.09;
    if (upperJaw.current) upperJaw.current.position.y = 0.1 + open;
    if (lowerJaw.current) lowerJaw.current.position.y = -0.1 - open;
    // eyes drift a little, independently of the jaws
    if (eyes.current) {
      eyes.current.position.y = Math.sin(t * 2.3) * 0.02;
      eyes.current.rotation.y = Math.sin(t * 0.7) * 0.25;
    }
  });

  return (
    <group position={position} scale={scale}>
      <group ref={root}>
        {/* ---- denture head ---- */}
        <group position={[0, 1.95, 0]}>
          <group ref={upperJaw} position={[0, 0.1, 0]}>
            <JawArc flip={false} />
          </group>
          <group ref={lowerJaw} position={[0, -0.1, 0]} rotation={[0, 0, Math.PI]}>
            <JawArc flip={false} />
          </group>
          <group ref={eyes}>
            <Eye x={-0.13} />
            <Eye x={0.13} />
          </group>
        </group>

        {/* ---- body: navy tailcoat ---- */}
        <mesh position={[0, 1.15, 0]} castShadow>
          <capsuleGeometry args={[0.3, 0.5, 6, 14]} />
          <meshStandardMaterial color={NAVY} />
        </mesh>
        {/* shirt front */}
        <mesh position={[0, 1.28, 0.26]}>
          <boxGeometry args={[0.18, 0.3, 0.06]} />
          <meshStandardMaterial color="#f5f2e8" />
        </mesh>
        {/* red bowtie */}
        <group position={[0, 1.46, 0.27]}>
          <mesh position={[-0.06, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.055, 0.11, 8]} />
            <meshStandardMaterial color="#d22f3e" />
          </mesh>
          <mesh position={[0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.055, 0.11, 8]} />
            <meshStandardMaterial color="#d22f3e" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshStandardMaterial color="#d22f3e" />
          </mesh>
        </group>
        {/* coat tails */}
        <mesh position={[-0.1, 0.75, -0.24]} rotation={[0.28, 0, 0.1]}>
          <boxGeometry args={[0.13, 0.45, 0.03]} />
          <meshStandardMaterial color={NAVY} />
        </mesh>
        <mesh position={[0.1, 0.75, -0.24]} rotation={[0.28, 0, -0.1]}>
          <boxGeometry args={[0.13, 0.45, 0.03]} />
          <meshStandardMaterial color={NAVY} />
        </mesh>

        {/* arms + white gloves */}
        <group position={[-0.38, 1.32, 0]} rotation={[0, 0, 0.45]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, 0.4, 10]} />
            <meshStandardMaterial color={NAVY} />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
        <group position={[0.38, 1.32, 0]} rotation={[0, 0, -0.45]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, 0.4, 10]} />
            <meshStandardMaterial color={NAVY} />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <sphereGeometry args={[0.1, 12, 12]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>

        {/* legs + shoes (dangling — he hovers) */}
        <mesh position={[-0.12, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.45, 10]} />
          <meshStandardMaterial color={NAVY_DARK} />
        </mesh>
        <mesh position={[0.12, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.06, 0.45, 10]} />
          <meshStandardMaterial color={NAVY_DARK} />
        </mesh>
        <mesh position={[-0.12, 0.3, 0.06]}>
          <boxGeometry args={[0.13, 0.09, 0.26]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
        <mesh position={[0.12, 0.3, 0.06]}>
          <boxGeometry args={[0.13, 0.09, 0.26]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
      </group>
    </group>
  );
}
