import { useMemo } from "react";
import { BackSide, CanvasTexture, DoubleSide, RepeatWrapping } from "three";

// Shared circus-tent interior: sawdust floor, red performance ring, and a
// red/cream striped canvas wall. Used by both the intro and the hub so the
// space reads as one continuous location.
function makeStripeTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 8;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#c0392b" : "#e8ddc7";
    ctx.fillRect(i * 32, 0, 32, 8);
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(10, 1);
  return tex;
}

export interface CircusTentProps {
  radius?: number;
}

export default function CircusTent({ radius = 16 }: CircusTentProps) {
  const stripe = useMemo(makeStripeTexture, []);
  return (
    <group>
      {/* sawdust floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial color="#c9a26b" />
      </mesh>
      {/* performance ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[radius * 0.59, radius * 0.63, 64]} />
        <meshStandardMaterial color="#b23b3b" side={DoubleSide} />
      </mesh>
      {/* striped tent wall */}
      <mesh position={[0, 8, 0]}>
        <cylinderGeometry args={[radius, radius, 18, 48, 1, true]} />
        <meshStandardMaterial map={stripe} side={BackSide} />
      </mesh>
    </group>
  );
}
