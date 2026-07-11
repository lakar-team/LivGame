import { useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Billboard, OrbitControls, Text } from "@react-three/drei";
import type { Group } from "three";
import Caine from "../components/Caine";
import PlayerModel from "../components/PlayerModel";
import { Ragatha, Jax, Gangle, Zooble, Kinger, Bubble } from "../components/CastNPCs";
import { useGameStore } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";
import { POMNI_APPEARANCE } from "../npcData";

// A design room: every character model on its own turntable so they can be
// reviewed/inspected — from any angle, via free orbit — before anyone plays
// the actual game. Purely a preview tool; nothing here affects game state.

interface Slot {
  label: string;
  node: ReactNode;
  labelHeight: number;
  pedestalColor: string;
}

function Pedestal({ x, z, slot }: { x: number; z: number; slot: Slot }) {
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 0.35;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[1.05, 1.12, 0.06, 32]} />
        <meshStandardMaterial color={slot.pedestalColor} />
      </mesh>
      <mesh position={[0, 0.066, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.94, 1.02, 32]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.55} />
      </mesh>
      <group ref={spin} position={[0, 0.06, 0]}>
        {slot.node}
      </group>
      <Billboard position={[0, slot.labelHeight, 0]}>
        <Text
          fontSize={0.26}
          color="white"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.02}
          outlineColor="black"
        >
          {slot.label}
        </Text>
      </Billboard>
    </group>
  );
}

export default function CastGallery() {
  const p1 = useGameStore((s) => s.p1);
  const p2 = useGameStore((s) => s.p2);
  const setPhase = useGameStore((s) => s.setPhase);

  const slots: Slot[] = [
    { label: "CAINE", node: <Caine scale={0.95} />, labelHeight: 3.15, pedestalColor: "#241f2b" },
    { label: "BUBBLE", node: <Bubble position={[0, 1.05, 0]} />, labelHeight: 1.75, pedestalColor: "#2ec4b6" },
    { label: "RAGATHA", node: <Ragatha />, labelHeight: 2.1, pedestalColor: "#3e6fd8" },
    { label: "JAX", node: <Jax />, labelHeight: 2.95, pedestalColor: "#ef8fa6" },
    { label: "GANGLE", node: <Gangle />, labelHeight: 2.2, pedestalColor: "#9aa0ad" },
    { label: "ZOOBLE", node: <Zooble />, labelHeight: 2.0, pedestalColor: "#58c9b9" },
    { label: "KINGER", node: <Kinger />, labelHeight: 2.0, pedestalColor: "#6a4a9c" },
    { label: "POMNI", node: <PlayerModel appearance={POMNI_APPEARANCE} />, labelHeight: 2.6, pedestalColor: "#e0454f" },
    {
      label: p1.name || "PLAYER 1",
      node: <PlayerModel appearance={p1} />,
      labelHeight: 2.6,
      pedestalColor: p1.primaryColor,
    },
    {
      label: p2.name || "PLAYER 2",
      node: <PlayerModel appearance={p2} />,
      labelHeight: 2.6,
      pedestalColor: p2.primaryColor,
    },
  ];

  const cols = 5;
  const dx = 3.4;
  const dz = 3.8;

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas shadows camera={{ position: [0, 10, 13], fov: 48 }}>
        <color attach="background" args={["#0d0716"]} />
        <fog attach="fog" args={["#0d0716", 24, 50]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[8, 14, 8]} intensity={1.0} castShadow />
        <pointLight position={[0, 8, 0]} intensity={16} distance={30} color="#c9b8ff" />

        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#1a1228" />
        </mesh>

        {slots.map((slot, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = (col - (cols - 1) / 2) * dx;
          const z = (row - 0.5) * dz;
          return <Pedestal key={slot.label + i} x={x} z={z} slot={slot} />;
        })}

        <OrbitControls
          target={[0, 1.2, 0]}
          minDistance={3}
          maxDistance={26}
          maxPolarAngle={Math.PI / 2.05}
        />
      </Canvas>

      <div
        style={{
          position: "absolute",
          top: 18,
          left: 20,
          padding: "10px 16px",
          borderRadius: 10,
          background: "#00000066",
          border: "1px solid #ffffff22",
          color: "white",
          fontFamily: "system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 600 }}>Cast Gallery</div>
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
          Drag to orbit · scroll to zoom · everyone auto-turns
        </div>
      </div>

      <button
        onClick={() => {
          audio.click();
          setPhase("creation");
        }}
        style={{
          position: "absolute",
          top: 18,
          right: 74,
          padding: "8px 16px",
          fontSize: 13,
          borderRadius: 8,
          border: "1px solid #ffffff44",
          background: "#00000066",
          color: "white",
          cursor: "pointer",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        ← Back
      </button>
    </div>
  );
}
