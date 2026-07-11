import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, Group, Mesh } from "three";
import PlayerModel from "../components/PlayerModel";
import Caine from "../components/Caine";
import CircusTent from "../components/CircusTent";
import { useGameStore } from "../state/gameStore";
import type { CharacterAppearance } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";

const GROUND_Y = 0;
const HOLE_Y = 12;
const GRAVITY = 12;
// Closed-form time to hit the ground from the hole: y = HOLE_Y - g/2 t^2.
const FALL_TIME = Math.sqrt((2 * (HOLE_Y - GROUND_Y)) / GRAVITY);

// --- environment ------------------------------------------------------------

function BlackHole() {
  const ring = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.6;
  });
  return (
    <group position={[0, HOLE_Y + 0.5, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.3, 48]} />
        <meshBasicMaterial color="#050308" side={DoubleSide} />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.4, 0.2, 16, 64]} />
        <meshStandardMaterial
          color="#7b2ff7"
          emissive="#9b6bff"
          emissiveIntensity={2.2}
        />
      </mesh>
      <pointLight position={[0, -1.5, 0]} color="#9b6bff" intensity={30} distance={16} />
    </group>
  );
}

// --- falling characters -----------------------------------------------------

interface FallerProps {
  appearance: CharacterAppearance;
  delay: number;
  x: number;
  z: number;
  spin: number;
  onLand?: () => void;
}

function Faller({ appearance, delay, x, z, spin, onLand }: FallerProps) {
  const ref = useRef<Group>(null);
  const landed = useRef(false);
  const start = useRef<number | null>(null);

  useFrame((state) => {
    const grp = ref.current;
    if (!grp) return;
    if (start.current === null) start.current = state.clock.elapsedTime;
    const t = state.clock.elapsedTime - start.current - delay;

    if (t <= 0) {
      grp.position.set(x, HOLE_Y, z);
      grp.visible = false;
      return;
    }
    grp.visible = true;

    let y = HOLE_Y - 0.5 * GRAVITY * t * t;
    if (y > GROUND_Y) {
      // tumbling fall
      grp.position.set(x, y, z);
      grp.rotation.set(Math.sin(t * spin) * 0.35, t * spin, Math.cos(t * spin) * 0.2);
      grp.scale.setScalar(1);
    } else {
      // impact + settle
      y = GROUND_Y;
      grp.position.set(x, y, z);
      const since = t - FALL_TIME;
      const squash = Math.max(0, 1 - since * 4);
      grp.scale.set(1 + squash * 0.35, 1 - squash * 0.35, 1 + squash * 0.35);
      // ease upright and face the camera (+z)
      const k = Math.min(1, since * 3);
      grp.rotation.x += (0 - grp.rotation.x) * k;
      grp.rotation.z += (0 - grp.rotation.z) * k;
      grp.rotation.y += (0 - grp.rotation.y) * k;
      if (!landed.current) {
        landed.current = true;
        onLand?.();
      }
    }
  });

  return (
    <group ref={ref} position={[x, HOLE_Y, z]}>
      <PlayerModel appearance={appearance} showName />
    </group>
  );
}

// --- camera + Caine reveal --------------------------------------------------

function CameraRig() {
  const { camera } = useThree();
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const k = Math.min(1, t / (FALL_TIME + 1.2));
    const ease = 1 - Math.pow(1 - k, 3);
    camera.position.set(0, 9 - ease * 6.4, 10 - ease * 2.5);
    camera.lookAt(0, HOLE_Y * (1 - ease) + 1.3 * ease, 0);
  });
  return null;
}

function CaineGreeter({ active }: { active: boolean }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    const grp = ref.current;
    if (!grp) return;
    const target = active ? 1 : 0;
    grp.scale.x += (target - grp.scale.x) * Math.min(1, dt * 5);
    grp.scale.y = grp.scale.z = grp.scale.x;
    grp.visible = grp.scale.x > 0.01;
  });
  return (
    <group ref={ref} position={[0, 0, 2.6]} scale={0}>
      <Caine scale={1.05} />
    </group>
  );
}

// --- screen -----------------------------------------------------------------

export default function IntroSequence() {
  const p1 = useGameStore((s) => s.p1);
  const p2 = useGameStore((s) => s.p2);
  const setPhase = useGameStore((s) => s.setPhase);
  const [showCaine, setShowCaine] = useState(false);
  const [showButton, setShowButton] = useState(false);
  const landCount = useRef(0);

  // Portal whoosh as the fall begins.
  useEffect(() => {
    audio.whoosh(1.6);
  }, []);

  function handleLand() {
    landCount.current += 1;
    audio.thud();
    if (landCount.current >= 2) {
      window.setTimeout(() => {
        setShowCaine(true);
        audio.caine();
      }, 500);
      window.setTimeout(() => setShowButton(true), 1400);
    }
  }

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: "#0a0a12" }}>
      <Canvas shadows camera={{ position: [0, 9, 10], fov: 55 }}>
        <color attach="background" args={["#120a1e"]} />
        <fog attach="fog" args={["#120a1e", 14, 34]} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[6, 12, 6]} intensity={0.9} castShadow />
        <CameraRig />
        <CircusTent />
        <BlackHole />
        <Faller appearance={p1} delay={0.3} x={-0.9} z={0} spin={2.4} onLand={handleLand} />
        <Faller appearance={p2} delay={0.7} x={1.1} z={0.4} spin={-2.0} onLand={handleLand} />
        <CaineGreeter active={showCaine} />
      </Canvas>

      {/* overlays */}
      <button
        onClick={() => {
          audio.click();
          setPhase("hub");
        }}
        style={{
          position: "absolute",
          top: 20,
          right: 74,
          padding: "8px 16px",
          fontSize: 13,
          borderRadius: 8,
          border: "1px solid #ffffff44",
          background: "#00000055",
          color: "white",
          cursor: "pointer",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        Skip ▶
      </button>

      {showCaine && (
        <div
          style={{
            position: "absolute",
            bottom: showButton ? 120 : 60,
            left: "50%",
            transform: "translateX(-50%)",
            maxWidth: 560,
            padding: "18px 24px",
            borderRadius: 14,
            background: "#1a1030dd",
            border: "1px solid #9b6bff66",
            color: "white",
            textAlign: "center",
            fontFamily: "system-ui, sans-serif",
            transition: "bottom 0.4s ease",
          }}
        >
          <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 4 }}>CAINE</div>
          <div style={{ fontSize: 18, lineHeight: 1.4 }}>
            Welcome, {p1.name || "newcomer"} and {p2.name || "friend"}, to the Digital
            Circus! Two new arrivals at once — how <em>delightful</em>! Come meet the
            others.
          </div>
        </div>
      )}

      {showButton && (
        <button
          onClick={() => {
            audio.click();
            setPhase("hub");
          }}
          style={{
            position: "absolute",
            bottom: 48,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "14px 28px",
            fontSize: 16,
            fontWeight: 600,
            borderRadius: 10,
            border: "none",
            background: "#ff5a5f",
            color: "white",
            cursor: "pointer",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          Step into the circus
        </button>
      )}
    </div>
  );
}
