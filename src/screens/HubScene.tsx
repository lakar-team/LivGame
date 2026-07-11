import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Vector3 } from "three";
import CircusTent from "../components/CircusTent";
import Caine from "../components/Caine";
import ControlledPlayer, { WASD, ARROWS } from "../components/ControlledPlayer";
import { IdleNPC, Ragatha, Jax, Gangle, Zooble, Kinger, Bubble } from "../components/CastNPCs";
import { useGameStore } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";

const BOUND = 8.6;
const CAM_OFFSET = new Vector3(0, 17, 14);
const CAINE_POS = new Vector3(5, 0, -2);
const TALK_RADIUS = 3.2;
const _mid = new Vector3();
const _tmp = new Vector3();

function MidpointCamera({
  aRef,
  bRef,
}: {
  aRef: MutableRefObject<Vector3>;
  bRef: MutableRefObject<Vector3>;
}) {
  const { camera } = useThree();
  useFrame(() => {
    _mid.copy(aRef.current).add(bRef.current).multiplyScalar(0.5);
    _tmp.set(_mid.x + CAM_OFFSET.x, CAM_OFFSET.y, _mid.z + CAM_OFFSET.z);
    camera.position.lerp(_tmp, 0.1);
    camera.lookAt(_mid.x, 1, _mid.z);
  });
  return null;
}

// Fires onChange only when either player crosses the interaction boundary.
function ProximityWatcher({
  aRef,
  bRef,
  target,
  radius,
  onChange,
}: {
  aRef: MutableRefObject<Vector3>;
  bRef: MutableRefObject<Vector3>;
  target: Vector3;
  radius: number;
  onChange: (inside: boolean) => void;
}) {
  const inside = useRef(false);
  useFrame(() => {
    const d = Math.min(aRef.current.distanceTo(target), bRef.current.distanceTo(target));
    const now = d < radius;
    if (now !== inside.current) {
      inside.current = now;
      onChange(now);
    }
  });
  return null;
}

function HubProps() {
  const poles = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return (
      <mesh key={i} position={[Math.cos(a) * 9.4, 3, Math.sin(a) * 9.4]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 6, 8]} />
        <meshStandardMaterial color="#caa25a" />
      </mesh>
    );
  });
  return (
    <group>
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.2, 2.5, 0.3, 32]} />
        <meshStandardMaterial color="#7a3b8f" />
      </mesh>
      <mesh position={[0, 0.32, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.0, 2.2, 32]} />
        <meshStandardMaterial color="#ffd54a" />
      </mesh>
      {poles}
    </group>
  );
}

const faceCenter = (x: number, z: number) => Math.atan2(-x, -z);

export default function HubScene() {
  const p1 = useGameStore((s) => s.p1);
  const p2 = useGameStore((s) => s.p2);
  const setPhase = useGameStore((s) => s.setPhase);
  const adventuresWon = useGameStore((s) => s.adventuresWon);
  const lastAdventureResult = useGameStore((s) => s.lastAdventureResult);
  const clearAdventureResult = useGameStore((s) => s.clearAdventureResult);

  const posA = useRef(new Vector3(-1.2, 0, 3));
  const posB = useRef(new Vector3(1.2, 0, 3));

  const [inRange, setInRange] = useState(false);
  const [talking, setTalking] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const inRangeRef = useRef(false);
  const talkingRef = useRef(false);

  // One-time toast reacting to the last adventure's outcome.
  useEffect(() => {
    if (!lastAdventureResult) return;
    setBanner(
      lastAdventureResult === "won"
        ? "CAINE: A splendid show! The crowd goes mild!"
        : "CAINE: Back so soon? The gumballs remain uncollected...",
    );
    clearAdventureResult();
    const id = window.setTimeout(() => setBanner(null), 7000);
    return () => window.clearTimeout(id);
  }, [lastAdventureResult, clearAdventureResult]);

  function closeDialogue() {
    talkingRef.current = false;
    setTalking(false);
  }

  function handleRangeChange(inside: boolean) {
    inRangeRef.current = inside;
    setInRange(inside);
    if (!inside) closeDialogue();
  }

  function startAdventure() {
    audio.click();
    setPhase("adventure");
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === "e" && inRangeRef.current && !talkingRef.current) {
        talkingRef.current = true;
        setTalking(true);
        audio.caine();
      } else if (key === "escape" && talkingRef.current) {
        closeDialogue();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas shadows camera={{ position: [0, 17, 17], fov: 42 }}>
        <color attach="background" args={["#160c22"]} />
        <fog attach="fog" args={["#160c22", 22, 48]} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[8, 16, 8]} intensity={0.9} castShadow />
        <pointLight position={[0, 8, 0]} intensity={20} distance={26} color="#ffd9a0" />
        <CircusTent />
        <HubProps />

        {/* Caine + Bubble */}
        <group position={[CAINE_POS.x, 0, CAINE_POS.z]} rotation={[0, faceCenter(CAINE_POS.x, CAINE_POS.z), 0]}>
          <Caine />
          <Billboard position={[0, 3.2, 0]}>
            <Text
              fontSize={0.28}
              color="#ffd54a"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.03}
              outlineColor="black"
            >
              CAINE
            </Text>
          </Billboard>
        </group>
        <Bubble position={[6.4, 1.6, -0.6]} />

        {/* the cast, hanging around the tent */}
        <IdleNPC position={[-3.5, 0, -5]} rotationY={faceCenter(-3.5, -5)} label="Ragatha" labelHeight={2.3}>
          <Ragatha />
        </IdleNPC>
        <IdleNPC position={[3, 0, -6]} rotationY={faceCenter(3, -6)} label="Jax" labelHeight={2.9}>
          <Jax />
        </IdleNPC>
        <IdleNPC position={[-6.2, 0, 0.5]} rotationY={faceCenter(-6.2, 0.5)} label="Gangle" labelHeight={2.4}>
          <Gangle />
        </IdleNPC>
        <IdleNPC position={[-4.5, 0, 4.8]} rotationY={faceCenter(-4.5, 4.8)} label="Zooble" labelHeight={2.2}>
          <Zooble />
        </IdleNPC>
        <IdleNPC position={[4.6, 0, 4.2]} rotationY={faceCenter(4.6, 4.2)} label="Kinger" labelHeight={2.2}>
          <Kinger />
        </IdleNPC>

        {/* players */}
        <ControlledPlayer appearance={p1} keymap={WASD} start={[-1.2, 3]} bound={BOUND} posRef={posA} />
        <ControlledPlayer appearance={p2} keymap={ARROWS} start={[1.2, 3]} bound={BOUND} posRef={posB} />

        <MidpointCamera aRef={posA} bRef={posB} />
        <ProximityWatcher
          aRef={posA}
          bRef={posB}
          target={CAINE_POS}
          radius={TALK_RADIUS}
          onChange={handleRangeChange}
        />
      </Canvas>

      {/* HUD */}
      <div
        style={{
          position: "absolute",
          top: 18,
          left: 20,
          padding: "10px 16px",
          borderRadius: 10,
          background: "#00000055",
          border: "1px solid #ffffff22",
          color: "white",
          fontFamily: "system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 600 }}>
          {p1.name || "P1"} & {p2.name || "P2"}
        </div>
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
          The Circus Hub · Adventures won: {adventuresWon}
        </div>
      </div>

      {banner && (
        <div
          style={{
            position: "absolute",
            top: 18,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "10px 20px",
            borderRadius: 10,
            background: "#1a1030dd",
            border: "1px solid #ffd54a66",
            color: "white",
            fontSize: 14,
            fontFamily: "system-ui, sans-serif",
            pointerEvents: "none",
            maxWidth: "60%",
          }}
        >
          {banner}
        </div>
      )}

      {!talking && (
        <div
          style={{
            position: "absolute",
            bottom: 18,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "8px 16px",
            borderRadius: 20,
            background: "#00000055",
            border: "1px solid #ffffff22",
            color: "white",
            fontSize: 13,
            fontFamily: "system-ui, sans-serif",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {inRange ? (
            <span>
              Press <b>E</b> to talk to Caine
            </span>
          ) : (
            <span>
              <b>P1:</b> WASD · <b>P2:</b> Arrow keys · walk up to Caine for an adventure
            </span>
          )}
        </div>
      )}

      {talking && (
        <div
          style={{
            position: "absolute",
            bottom: 40,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(620px, 90%)",
            padding: "20px 24px",
            borderRadius: 14,
            background: "#1a1030ee",
            border: "1px solid #ffd54a66",
            color: "white",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div style={{ fontSize: 13, letterSpacing: 1, color: "#ffd54a", marginBottom: 6 }}>
            CAINE
          </div>
          <div style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 18 }}>
            Ladies and gentle-jesters! I present... the <em>GUMBALL GAUNTLET</em>! Scoop up
            every last gumball before the clock runs out — and do mind the taffy spinner,
            it has a <em>wicked</em> swing. Ready to earn your stripes?
          </div>
          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button
              onClick={startAdventure}
              style={{
                padding: "10px 18px",
                fontSize: 14,
                fontWeight: 600,
                borderRadius: 8,
                border: "none",
                background: "#2ec4b6",
                color: "#0a2a26",
                cursor: "pointer",
              }}
            >
              Start the adventure!
            </button>
            <button
              onClick={() => {
                audio.click();
                closeDialogue();
              }}
              style={{
                padding: "10px 18px",
                fontSize: 14,
                fontWeight: 600,
                borderRadius: 8,
                border: "none",
                background: "#ff5a5f",
                color: "white",
                cursor: "pointer",
              }}
            >
              Not yet (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
