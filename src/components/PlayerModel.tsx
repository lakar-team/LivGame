import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import type { Group } from "three";
import type { CharacterAppearance, FaceId, HatId, OutfitId } from "../state/gameStore";

// Fully articulated, customizable player avatar built from primitives:
// swinging arms/legs (walk cycle driven by speedRef), swappable hats, outfits
// and faces so a player can be a jester, a dapper suit, a dress-wearer or an
// overalls kid — whatever they fancy. Placeholder-quality but expressive.

export interface PlayerModelProps {
  appearance: CharacterAppearance;
  showName?: boolean;
  /** Current movement speed; drives the walk cycle. Optional (idle if absent). */
  speedRef?: MutableRefObject<number>;
}

const DARK = "#23233c";
const GOLD = "#ffd54a";

function Hat({ hat, primary, accent }: { hat: HatId; primary: string; accent: string }) {
  if (hat === "none") return null;
  if (hat === "jester") {
    return (
      <group position={[0, 1.86, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.26, 0.29, 0.12, 16]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        <group position={[-0.14, 0.04, 0]} rotation={[0, 0, 0.55]}>
          <mesh castShadow position={[0, 0.24, 0]}>
            <coneGeometry args={[0.09, 0.48, 12]} />
            <meshStandardMaterial color={primary} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color={GOLD} metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
        <group position={[0.14, 0.04, 0]} rotation={[0, 0, -0.55]}>
          <mesh castShadow position={[0, 0.24, 0]}>
            <coneGeometry args={[0.09, 0.48, 12]} />
            <meshStandardMaterial color={accent} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color={GOLD} metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
      </group>
    );
  }
  if (hat === "tophat") {
    return (
      <group position={[0, 1.86, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.03, 20]} />
          <meshStandardMaterial color="#241f2b" />
        </mesh>
        <mesh castShadow position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.4, 20]} />
          <meshStandardMaterial color="#241f2b" />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.215, 0.215, 0.08, 20]} />
          <meshStandardMaterial color={accent} />
        </mesh>
      </group>
    );
  }
  if (hat === "crown") {
    return (
      <group position={[0, 1.88, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.22, 0.24, 0.14, 16]} />
          <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.19, 0.12, Math.sin(a) * 0.19]}>
              <coneGeometry args={[0.045, 0.12, 8]} />
              <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
            </mesh>
          );
        })}
        <mesh position={[0, 0, 0.23]}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial color={accent} />
        </mesh>
      </group>
    );
  }
  // bow
  return (
    <group position={[0, 1.9, 0]}>
      <mesh position={[-0.12, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.2, 10]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.2, 10]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color={accent} />
      </mesh>
    </group>
  );
}

function Face({ face }: { face: FaceId }) {
  const white = "#ffffff";
  const dark = "#1a1a1a";
  if (face === "cool") {
    return (
      <group position={[0, 1.66, 0.2]}>
        <mesh>
          <boxGeometry args={[0.36, 0.1, 0.06]} />
          <meshStandardMaterial color="#111118" />
        </mesh>
        <mesh position={[0.04, -0.13, 0]} rotation={[0, 0, 0.25]}>
          <boxGeometry args={[0.12, 0.02, 0.03]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
    );
  }
  if (face === "cyclops") {
    return (
      <group position={[0, 1.66, 0.2]}>
        <mesh>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial color={white} />
        </mesh>
        <mesh position={[0, 0, 0.07]}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[0, -0.16, 0]}>
          <boxGeometry args={[0.1, 0.02, 0.03]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
    );
  }
  if (face === "happy") {
    return (
      <group position={[0, 1.66, 0.2]}>
        <mesh position={[-0.09, 0.02, 0]}>
          <sphereGeometry args={[0.06, 14, 14]} />
          <meshStandardMaterial color={white} />
        </mesh>
        <mesh position={[0.09, 0.02, 0]}>
          <sphereGeometry args={[0.06, 14, 14]} />
          <meshStandardMaterial color={white} />
        </mesh>
        <mesh position={[-0.09, 0.02, 0.045]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[0.09, 0.02, 0.045]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color={dark} />
        </mesh>
        <mesh position={[0, -0.08, 0.02]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.08, 0.018, 8, 16, Math.PI]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
    );
  }
  // anxious
  return (
    <group position={[0, 1.66, 0.2]}>
      <mesh position={[-0.1, 0.02, 0]}>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color={white} />
      </mesh>
      <mesh position={[0.1, 0.02, 0]}>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color={white} />
      </mesh>
      <mesh position={[-0.1, 0.02, 0.05]}>
        <sphereGeometry args={[0.033, 10, 10]} />
        <meshStandardMaterial color={dark} />
      </mesh>
      <mesh position={[0.1, 0.02, 0.05]}>
        <sphereGeometry args={[0.033, 10, 10]} />
        <meshStandardMaterial color={dark} />
      </mesh>
      <mesh position={[0, -0.1, 0.01]} scale={[1, 1.4, 0.5]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial color={dark} />
      </mesh>
    </group>
  );
}

function Torso({ outfit, primary, accent }: { outfit: OutfitId; primary: string; accent: string }) {
  if (outfit === "suit") {
    return (
      <group>
        <mesh position={[0, 0.93, 0]} castShadow>
          <capsuleGeometry args={[0.26, 0.5, 6, 12]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        {/* shirt front */}
        <mesh position={[0, 1.05, 0.22]}>
          <boxGeometry args={[0.16, 0.3, 0.06]} />
          <meshStandardMaterial color="#f5f2e8" />
        </mesh>
        {/* bowtie */}
        <group position={[0, 1.24, 0.24]}>
          <mesh position={[-0.05, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.045, 0.09, 8]} />
            <meshStandardMaterial color={accent} />
          </mesh>
          <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.045, 0.09, 8]} />
            <meshStandardMaterial color={accent} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshStandardMaterial color={accent} />
          </mesh>
        </group>
        {/* coat tails */}
        <mesh position={[-0.09, 0.55, -0.22]} rotation={[0.3, 0, 0.08]}>
          <boxGeometry args={[0.11, 0.4, 0.03]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        <mesh position={[0.09, 0.55, -0.22]} rotation={[0.3, 0, -0.08]}>
          <boxGeometry args={[0.11, 0.4, 0.03]} />
          <meshStandardMaterial color={primary} />
        </mesh>
      </group>
    );
  }
  if (outfit === "dress") {
    return (
      <group>
        <mesh position={[0, 0.62, 0]} castShadow>
          <coneGeometry args={[0.45, 0.72, 20]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.44, 0.46, 0.06, 20]} />
          <meshStandardMaterial color={accent} />
        </mesh>
        <mesh position={[0, 1.08, 0]} castShadow>
          <capsuleGeometry args={[0.22, 0.3, 6, 12]} />
          <meshStandardMaterial color={accent} />
        </mesh>
      </group>
    );
  }
  if (outfit === "overalls") {
    return (
      <group>
        <mesh position={[0, 0.93, 0]} castShadow>
          <capsuleGeometry args={[0.26, 0.5, 6, 12]} />
          <meshStandardMaterial color={accent} />
        </mesh>
        {/* bib */}
        <mesh position={[0, 0.98, 0.23]}>
          <boxGeometry args={[0.3, 0.28, 0.06]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        {/* waist */}
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.275, 0.285, 0.24, 16]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        {/* straps */}
        <mesh position={[-0.11, 1.18, 0.11]} rotation={[0.5, 0, 0]}>
          <boxGeometry args={[0.06, 0.3, 0.02]} />
          <meshStandardMaterial color={primary} />
        </mesh>
        <mesh position={[0.11, 1.18, 0.11]} rotation={[0.5, 0, 0]}>
          <boxGeometry args={[0.06, 0.3, 0.02]} />
          <meshStandardMaterial color={primary} />
        </mesh>
      </group>
    );
  }
  // jester — two-tone harlequin
  return (
    <group>
      <mesh position={[0, 0.93, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.5, 6, 12]} />
        <meshStandardMaterial color={primary} />
      </mesh>
      {/* ruffle collar */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <coneGeometry args={[0.36, 0.14, 12]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      {/* harlequin diamonds */}
      <mesh position={[0, 1.02, 0.24]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.12, 0.12, 0.02]} />
        <meshStandardMaterial color={accent} />
      </mesh>
      <mesh position={[0, 0.78, 0.25]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.12, 0.12, 0.02]} />
        <meshStandardMaterial color={accent} />
      </mesh>
    </group>
  );
}

function legColors(outfit: OutfitId, primary: string, accent: string, head: string): [string, string] {
  if (outfit === "jester") return [accent, primary]; // mismatched harlequin legs
  if (outfit === "suit") return [DARK, DARK];
  if (outfit === "dress") return [head, head];
  return [primary, primary]; // overalls
}

export default function PlayerModel({ appearance, showName = false, speedRef }: PlayerModelProps) {
  const { name, headColor, primaryColor, accentColor, hat, outfit, face } = appearance;
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const phase = useRef(0);
  const amp = useRef(0);

  useFrame((_, dt) => {
    const target = speedRef && speedRef.current > 0.1 ? 1 : 0;
    amp.current += (target - amp.current) * Math.min(1, dt * 8);
    if (target > 0) phase.current += dt * 7.5;
    const s = Math.sin(phase.current) * 0.6 * amp.current;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (armL.current) armL.current.rotation.x = -s * 0.8;
    if (armR.current) armR.current.rotation.x = s * 0.8;
  });

  const [legColL, legColR] = legColors(outfit, primaryColor, accentColor, headColor);

  return (
    <group>
      {/* legs (hips at y=0.55) */}
      <group ref={legL} position={[-0.13, 0.55, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.075, 0.5, 10]} />
          <meshStandardMaterial color={legColL} />
        </mesh>
        <mesh position={[0, -0.52, 0.05]}>
          <boxGeometry args={[0.14, 0.08, 0.24]} />
          <meshStandardMaterial color="#2b2b2b" />
        </mesh>
      </group>
      <group ref={legR} position={[0.13, 0.55, 0]}>
        <mesh position={[0, -0.26, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.075, 0.5, 10]} />
          <meshStandardMaterial color={legColR} />
        </mesh>
        <mesh position={[0, -0.52, 0.05]}>
          <boxGeometry args={[0.14, 0.08, 0.24]} />
          <meshStandardMaterial color="#2b2b2b" />
        </mesh>
      </group>

      <Torso outfit={outfit} primary={primaryColor} accent={accentColor} />

      {/* arms (shoulders at y=1.18) */}
      <group ref={armL} position={[-0.33, 1.18, 0]} rotation={[0, 0, 0.15]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.06, 0.4, 10]} />
          <meshStandardMaterial color={outfit === "dress" ? headColor : primaryColor} />
        </mesh>
        <mesh position={[0, -0.44, 0]}>
          <sphereGeometry args={[0.085, 12, 12]} />
          <meshStandardMaterial color={outfit === "suit" ? "#ffffff" : headColor} />
        </mesh>
      </group>
      <group ref={armR} position={[0.33, 1.18, 0]} rotation={[0, 0, -0.15]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.06, 0.4, 10]} />
          <meshStandardMaterial color={outfit === "dress" ? headColor : primaryColor} />
        </mesh>
        <mesh position={[0, -0.44, 0]}>
          <sphereGeometry args={[0.085, 12, 12]} />
          <meshStandardMaterial color={outfit === "suit" ? "#ffffff" : headColor} />
        </mesh>
      </group>

      {/* head */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.27, 24, 24]} />
        <meshStandardMaterial color={headColor} />
      </mesh>
      <Face face={face} />
      <Hat hat={hat} primary={primaryColor} accent={accentColor} />

      {showName && name && (
        <Billboard position={[0, 2.5, 0]}>
          <Text
            fontSize={0.24}
            color="white"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.02}
            outlineColor="black"
          >
            {name}
          </Text>
        </Billboard>
      )}
    </group>
  );
}
