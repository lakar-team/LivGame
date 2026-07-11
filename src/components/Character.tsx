import { Billboard, Text } from "@react-three/drei";
import { complementary, adjust } from "../util/color";

// The player / arrival avatar — a harlequin jester, matching the "new arrival
// gets abstracted into a jester" premise of the circus. Built from primitives:
// a two-tone body, ruffle collar, pale face with big anxious eyes, and the
// signature two-pointed belled jester hat. Placeholder until (if ever) a real
// modeled/rigged asset pipeline exists, but recognizable by silhouette.
export interface CharacterProps {
  skinColor: string;
  outfitColor: string;
  /** Secondary harlequin color; defaults to the complement of outfitColor. */
  accentColor?: string;
  name?: string;
  position?: [number, number, number];
  rotationY?: number;
}

function JesterHat({ colorA, colorB }: { colorA: string; colorB: string }) {
  return (
    <group position={[0, 1.84, 0]}>
      {/* band around the head */}
      <mesh castShadow>
        <cylinderGeometry args={[0.28, 0.31, 0.13, 16]} />
        <meshStandardMaterial color={colorA} />
      </mesh>
      {/* left floppy point + bell */}
      <group position={[-0.15, 0.05, 0]} rotation={[0, 0, 0.55]}>
        <mesh castShadow position={[0, 0.25, 0]}>
          <coneGeometry args={[0.1, 0.52, 12]} />
          <meshStandardMaterial color={colorA} />
        </mesh>
        <mesh position={[0, 0.54, 0]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
      {/* right floppy point + bell */}
      <group position={[0.15, 0.05, 0]} rotation={[0, 0, -0.55]}>
        <mesh castShadow position={[0, 0.25, 0]}>
          <coneGeometry args={[0.1, 0.52, 12]} />
          <meshStandardMaterial color={colorB} />
        </mesh>
        <mesh position={[0, 0.54, 0]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial color="#ffd54a" metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

export default function Character({
  skinColor,
  outfitColor,
  accentColor,
  name,
  position = [0, 0, 0],
  rotationY = 0,
}: CharacterProps) {
  const accent = accentColor ?? complementary(outfitColor);
  const collar = adjust(outfitColor, 0, 0, 0.18);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* torso */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.32, 0.7, 6, 12]} />
        <meshStandardMaterial color={outfitColor} />
      </mesh>
      {/* ruffle collar */}
      <mesh position={[0, 1.22, 0]} castShadow>
        <coneGeometry args={[0.4, 0.16, 12]} />
        <meshStandardMaterial color={collar} />
      </mesh>
      {/* head */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.3, 24, 24]} />
        <meshStandardMaterial color={skinColor} />
      </mesh>
      {/* eyes (big, anxious) */}
      <group position={[0, 1.64, 0.24]}>
        <mesh position={[-0.11, 0, 0]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.11, 0, 0]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.11, 0, 0.05]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[0.11, 0, 0.05]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      </group>
      <JesterHat colorA={outfitColor} colorB={accent} />
      {name && (
        <Billboard position={[0, 2.55, 0]}>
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
