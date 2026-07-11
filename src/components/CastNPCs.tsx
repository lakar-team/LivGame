import { useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import type { Group } from "three";

// The main Digital Circus cast as procedural primitive models — each built to
// be recognizable by silhouette and palette: Ragatha the ragdoll, Jax the tall
// purple rabbit, Gangle the ribbon-and-mask, Zooble the mismatched parts,
// Kinger the chess king, and Bubble. Placeholder fidelity, faithful shapes.

const DARK = "#1a1a1a";

function Eyes({
  y,
  z,
  gap = 0.09,
  r = 0.055,
  color = "#ffffff",
  pupil = DARK,
}: {
  y: number;
  z: number;
  gap?: number;
  r?: number;
  color?: string;
  pupil?: string;
}) {
  return (
    <group position={[0, y, z]}>
      <mesh position={[-gap, 0, 0]}>
        <sphereGeometry args={[r, 12, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[gap, 0, 0]}>
        <sphereGeometry args={[r, 12, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[-gap, 0, r * 0.65]}>
        <sphereGeometry args={[r * 0.45, 8, 8]} />
        <meshStandardMaterial color={pupil} />
      </mesh>
      <mesh position={[gap, 0, r * 0.65]}>
        <sphereGeometry args={[r * 0.45, 8, 8]} />
        <meshStandardMaterial color={pupil} />
      </mesh>
    </group>
  );
}

function Smile({ y, z, r = 0.08 }: { y: number; z: number; r?: number }) {
  return (
    <mesh position={[0, y, z]} rotation={[0, 0, Math.PI]}>
      <torusGeometry args={[r, 0.016, 8, 16, Math.PI]} />
      <meshStandardMaterial color={DARK} />
    </mesh>
  );
}

/** Gentle idle bob + name label wrapper for hub NPCs. */
export function IdleNPC({
  children,
  position,
  rotationY = 0,
  label,
  labelHeight = 2.4,
  bobAmp = 0.04,
  bobSpeed = 1.5,
}: {
  children: ReactNode;
  position: [number, number, number];
  rotationY?: number;
  label: string;
  labelHeight?: number;
  bobAmp?: number;
  bobSpeed?: number;
}) {
  const inner = useRef<Group>(null);
  const phase = useMemo(() => position[0] * 2.1 + position[2] * 1.3, [position]);
  useFrame((state) => {
    if (inner.current) {
      inner.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * bobSpeed + phase)) * bobAmp;
    }
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={inner}>{children}</group>
      <Billboard position={[0, labelHeight, 0]}>
        <Text
          fontSize={0.22}
          color="#ffd54a"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.02}
          outlineColor="black"
        >
          {label}
        </Text>
      </Billboard>
    </group>
  );
}

// ---- Ragatha: ragdoll, red yarn hair, blue dress, striped stockings --------
export function Ragatha() {
  const stripes = [0, 1, 2];
  return (
    <group>
      {/* striped legs */}
      {[-0.12, 0.12].map((x) => (
        <group key={x}>
          {stripes.map((i) => (
            <mesh key={i} position={[x, 0.09 + i * 0.17, 0]}>
              <cylinderGeometry args={[0.065, 0.065, 0.17, 10]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#d84a4a" : "#f2ece0"} />
            </mesh>
          ))}
          <mesh position={[x, 0.03, 0.05]}>
            <boxGeometry args={[0.12, 0.07, 0.2]} />
            <meshStandardMaterial color="#7a4a2b" />
          </mesh>
        </group>
      ))}
      {/* dress */}
      <mesh position={[0, 0.75, 0]} castShadow>
        <coneGeometry args={[0.42, 0.65, 18]} />
        <meshStandardMaterial color="#3e6fd8" />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <cylinderGeometry args={[0.41, 0.43, 0.06, 18]} />
        <meshStandardMaterial color="#f2ece0" />
      </mesh>
      <mesh position={[0, 1.14, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.28, 6, 12]} />
        <meshStandardMaterial color="#3e6fd8" />
      </mesh>
      {/* arms */}
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 1.05, 0]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]} castShadow>
          <capsuleGeometry args={[0.055, 0.34, 4, 8]} />
          <meshStandardMaterial color="#f7cba6" />
        </mesh>
      ))}
      {/* head */}
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[0.26, 20, 20]} />
        <meshStandardMaterial color="#f7cba6" />
      </mesh>
      <Eyes y={1.58} z={0.2} />
      <Smile y={1.47} z={0.21} />
      {/* yarn hair: arc of red spheres + side strands */}
      {[-2, -1, 0, 1, 2].map((i) => (
        <mesh key={i} position={[i * 0.11, 1.76 - Math.abs(i) * 0.03, 0.02]}>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshStandardMaterial color="#c8422e" />
        </mesh>
      ))}
      {[-0.24, 0.24].map((x) => (
        <mesh key={x} position={[x, 1.5, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.3, 4, 8]} />
          <meshStandardMaterial color="#c8422e" />
        </mesh>
      ))}
    </group>
  );
}

// ---- Jax: tall, lanky purple rabbit — smug visor eyes, pink overalls -------
export function Jax() {
  const LAV = "#a97fd6";
  const LAV_DARK = "#8a63c0";
  const PINK = "#ef8fa6";
  const YELLOW = "#ffd54a";
  return (
    <group>
      {/* long thin legs */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.54, 0]} castShadow>
          <cylinderGeometry args={[0.052, 0.046, 0.92, 10]} />
          <meshStandardMaterial color={LAV} />
        </mesh>
      ))}
      {/* pink ankle cuffs */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.052, 0.026, 8, 14]} />
          <meshStandardMaterial color={PINK} />
        </mesh>
      ))}
      {/* yellow feet */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 0.045, 0.08]} castShadow>
          <boxGeometry args={[0.1, 0.08, 0.26]} />
          <meshStandardMaterial color={YELLOW} />
        </mesh>
      ))}

      {/* purple torso (long-sleeve top peeking above the bib) */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <capsuleGeometry args={[0.185, 0.42, 6, 12]} />
        <meshStandardMaterial color={LAV} />
      </mesh>
      {/* pink waist band */}
      <mesh position={[0, 1.03, 0]}>
        <cylinderGeometry args={[0.2, 0.21, 0.18, 14]} />
        <meshStandardMaterial color={PINK} />
      </mesh>
      {/* pink overalls bib */}
      <mesh position={[0, 1.28, 0.165]}>
        <boxGeometry args={[0.28, 0.32, 0.05]} />
        <meshStandardMaterial color={PINK} />
      </mesh>
      {/* round belly patch */}
      <mesh position={[0, 1.24, 0.2]}>
        <cylinderGeometry args={[0.08, 0.08, 0.02, 20]} />
        <meshStandardMaterial color={LAV_DARK} />
      </mesh>
      {/* shoulder straps */}
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 1.46, 0.06]} rotation={[0.15, 0, 0]}>
          <boxGeometry args={[0.06, 0.34, 0.04]} />
          <meshStandardMaterial color={PINK} />
        </mesh>
      ))}
      {/* purple shoulder poms */}
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 1.62, 0.06]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshStandardMaterial color={LAV_DARK} />
        </mesh>
      ))}

      {/* long thin arms — right hand out, left hand resting near the hip */}
      <group position={[0.24, 1.58, 0]} rotation={[0, 0, -0.6]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.042, 0.68, 10]} />
          <meshStandardMaterial color={LAV} />
        </mesh>
        <mesh position={[0, -0.72, 0]}>
          <sphereGeometry args={[0.075, 12, 12]} />
          <meshStandardMaterial color={YELLOW} />
        </mesh>
      </group>
      <group position={[-0.24, 1.58, 0]} rotation={[0.3, 0, 0.85]}>
        <mesh position={[0, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.042, 0.6, 10]} />
          <meshStandardMaterial color={LAV} />
        </mesh>
        <mesh position={[0, -0.62, 0]}>
          <sphereGeometry args={[0.075, 12, 12]} />
          <meshStandardMaterial color={YELLOW} />
        </mesh>
      </group>

      {/* small head atop the long body */}
      <mesh position={[0, 1.83, 0]} castShadow>
        <sphereGeometry args={[0.2, 20, 20]} />
        <meshStandardMaterial color={LAV} />
      </mesh>
      {/* smug dark visor across the eyes */}
      <mesh position={[0, 1.88, 0.155]} scale={[1, 0.55, 0.4]}>
        <sphereGeometry args={[0.135, 20, 20]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[-0.055, 1.895, 0.2]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.06, 0.014, 0.01]} />
        <meshStandardMaterial color="#3a2a55" />
      </mesh>
      <mesh position={[0.055, 1.895, 0.2]} rotation={[0, 0, 0.35]}>
        <boxGeometry args={[0.06, 0.014, 0.01]} />
        <meshStandardMaterial color="#3a2a55" />
      </mesh>
      {/* huge toothy grin */}
      <mesh position={[0, 1.72, 0.17]} scale={[1.5, 0.85, 0.5]}>
        <sphereGeometry args={[0.115, 20, 20]} />
        <meshStandardMaterial color="#3a1f24" />
      </mesh>
      <mesh position={[0, 1.755, 0.21]} scale={[1.4, 0.55, 0.4]}>
        <sphereGeometry args={[0.105, 20, 20]} />
        <meshStandardMaterial color="#fbf7ec" />
      </mesh>
      {[-0.1, -0.033, 0.033, 0.1].map((x) => (
        <mesh key={x} position={[x, 1.7, 0.235]}>
          <boxGeometry args={[0.05, 0.075, 0.02]} />
          <meshStandardMaterial color="#fbf7ec" />
        </mesh>
      ))}
      {/* long ears, close together, standing straight up */}
      <mesh position={[-0.07, 2.32, -0.01]} rotation={[0, 0, 0.05]} castShadow>
        <capsuleGeometry args={[0.05, 0.62, 4, 10]} />
        <meshStandardMaterial color={LAV} />
      </mesh>
      <mesh position={[0.07, 2.32, -0.01]} rotation={[0, 0, -0.05]} castShadow>
        <capsuleGeometry args={[0.05, 0.62, 4, 10]} />
        <meshStandardMaterial color={LAV} />
      </mesh>
      {/* inner-ear tint */}
      <mesh position={[-0.07, 2.32, 0.035]} rotation={[0, 0, 0.05]}>
        <capsuleGeometry args={[0.025, 0.5, 4, 8]} />
        <meshStandardMaterial color={PINK} />
      </mesh>
      <mesh position={[0.07, 2.32, 0.035]} rotation={[0, 0, -0.05]}>
        <capsuleGeometry args={[0.025, 0.5, 4, 8]} />
        <meshStandardMaterial color={PINK} />
      </mesh>
    </group>
  );
}

// ---- Gangle: comedy mask on a twist of ribbons ------------------------------
export function Gangle() {
  const RIBBON = "#9aa0ad";
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[0, 0.3 + i * 0.32, 0]}
          rotation={[0, (i % 2 === 0 ? 1 : -1) * 0.5, 0]}
          castShadow
        >
          <boxGeometry args={[0.32, 0.34, 0.03]} />
          <meshStandardMaterial color={RIBBON} />
        </mesh>
      ))}
      {/* comedy mask face */}
      <mesh position={[0, 1.62, 0.03]} scale={[1, 1.25, 0.45]} castShadow>
        <sphereGeometry args={[0.22, 20, 20]} />
        <meshStandardMaterial color="#f4f0e6" />
      </mesh>
      {/* painted smile */}
      <mesh position={[0, 1.53, 0.14]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.08, 0.018, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#c8362e" />
      </mesh>
      {/* eye slits */}
      <mesh position={[-0.07, 1.68, 0.14]} scale={[1, 0.45, 0.4]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[0.07, 1.68, 0.14]} scale={[1, 0.45, 0.4]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      {/* little red bow on top */}
      <group position={[0, 1.92, 0]}>
        <mesh position={[-0.07, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.05, 0.1, 8]} />
          <meshStandardMaterial color="#c8362e" />
        </mesh>
        <mesh position={[0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.05, 0.1, 8]} />
          <meshStandardMaterial color="#c8362e" />
        </mesh>
      </group>
    </group>
  );
}

// ---- Zooble: mismatched toy parts -------------------------------------------
export function Zooble() {
  return (
    <group>
      {/* mismatched legs: one yellow cylinder, one green box */}
      <mesh position={[-0.12, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.55, 10]} />
        <meshStandardMaterial color="#ffb703" />
      </mesh>
      <mesh position={[0.12, 0.26, 0]} castShadow>
        <boxGeometry args={[0.13, 0.52, 0.13]} />
        <meshStandardMaterial color="#57cc7a" />
      </mesh>
      {/* body */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.24, 0.55, 14]} />
        <meshStandardMaterial color="#58c9b9" />
      </mesh>
      {/* pink tube arm */}
      <mesh position={[-0.32, 0.95, 0]} rotation={[0, 0, 0.5]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 0.5, 10]} />
        <meshStandardMaterial color="#ff7bac" />
      </mesh>
      {/* spring arm: descending purple spheres */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0.3 + i * 0.07, 1.0 - i * 0.14, 0]}>
          <sphereGeometry args={[0.085 - i * 0.015, 12, 12]} />
          <meshStandardMaterial color="#8338ec" />
        </mesh>
      ))}
      {/* boxy head, one eye */}
      <mesh position={[0, 1.38, 0]} castShadow>
        <boxGeometry args={[0.34, 0.3, 0.3]} />
        <meshStandardMaterial color="#d64fa8" />
      </mesh>
      <mesh position={[0.05, 1.4, 0.16]}>
        <sphereGeometry args={[0.09, 14, 14]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.05, 1.4, 0.23]}>
        <sphereGeometry args={[0.04, 10, 10]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[-0.08, 1.36, 0.16]}>
        <boxGeometry args={[0.1, 0.02, 0.02]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      {/* antennae */}
      <mesh position={[-0.08, 1.62, 0]} rotation={[0, 0, 0.25]}>
        <cylinderGeometry args={[0.015, 0.015, 0.22, 6]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[-0.11, 1.74, 0]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial color="#ffb703" />
      </mesh>
      <mesh position={[0.08, 1.62, 0]} rotation={[0, 0, -0.25]}>
        <cylinderGeometry args={[0.015, 0.015, 0.22, 6]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[0.11, 1.74, 0]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial color="#58c9b9" />
      </mesh>
    </group>
  );
}

// ---- Kinger: anxious white chess king ---------------------------------------
export function Kinger() {
  const WHITE = "#f2efe6";
  return (
    <group>
      {/* base */}
      <mesh position={[0, 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.4, 0.44, 0.14, 20]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      {/* tapering body */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.34, 0.85, 18]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      {/* collar */}
      <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.24, 0.05, 10, 20]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      {/* purple cape */}
      <mesh position={[0, 0.72, -0.28]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.5, 0.85, 0.03]} />
        <meshStandardMaterial color="#6a4a9c" />
      </mesh>
      {/* head */}
      <mesh position={[0, 1.32, 0]} castShadow>
        <sphereGeometry args={[0.28, 20, 20]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      {/* big worried eyes */}
      <Eyes y={1.38} z={0.21} r={0.075} gap={0.1} />
      {/* cross on top */}
      <mesh position={[0, 1.72, 0]}>
        <boxGeometry args={[0.05, 0.2, 0.05]} />
        <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.76, 0]}>
        <boxGeometry args={[0.16, 0.05, 0.05]} />
        <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
      </mesh>
    </group>
  );
}

// ---- Bubble: Caine's translucent, spiky-toothed sidekick ---------------------
const BUBBLE_UPPER = [-0.15, -0.09, -0.03, 0.03, 0.09, 0.15];
const BUBBLE_LOWER = [-0.11, -0.037, 0.037, 0.11];

function BubbleMouth() {
  return (
    <group position={[0, -0.05, 0.2]}>
      {/* dark mouth interior */}
      <mesh scale={[1, 0.72, 0.35]}>
        <sphereGeometry args={[0.19, 16, 16]} />
        <meshStandardMaterial color="#2a0d12" />
      </mesh>
      {/* upper spiky teeth, pointing down into the mouth */}
      {BUBBLE_UPPER.map((x, i) => (
        <mesh key={`u${i}`} position={[x, 0.08, 0.08]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.027, 0.1, 5]} />
          <meshStandardMaterial color="#f7f3e8" />
        </mesh>
      ))}
      {/* lower spiky teeth, pointing up */}
      {BUBBLE_LOWER.map((x, i) => (
        <mesh key={`l${i}`} position={[x, -0.09, 0.08]}>
          <coneGeometry args={[0.024, 0.08, 5]} />
          <meshStandardMaterial color="#f7f3e8" />
        </mesh>
      ))}
    </group>
  );
}

export function Bubble({ position = [0, 1.5, 0] as [number, number, number] }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.8) * 0.15;
    }
  });
  return (
    <group ref={ref} position={position}>
      {/* eyes + teeth first so they read as being *inside* the glassy shell */}
      <mesh position={[-0.1, 0.08, 0.22]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <mesh position={[0.1, 0.08, 0.22]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color={DARK} />
      </mesh>
      <BubbleMouth />
      {/* glassy transparent shell (drawn last, blends over the face) */}
      <mesh>
        <sphereGeometry args={[0.32, 24, 24]} />
        <meshStandardMaterial
          color="#bfe8ff"
          transparent
          opacity={0.22}
          roughness={0.05}
          metalness={0}
        />
      </mesh>
      {/* specular highlight to sell the glass */}
      <mesh position={[-0.13, 0.16, 0.18]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.6}
          roughness={0.1}
        />
      </mesh>
    </group>
  );
}
