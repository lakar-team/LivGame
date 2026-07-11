import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import ControlledPlayer, { WASD, ARROWS } from "../components/ControlledPlayer";
import { useGameStore } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";

// Adventure #1 — "The Gumball Gauntlet" (tutorial). Caine scatters gumballs
// across a candy arena; both players must collect them all before the timer
// runs out while dodging the spinning taffy bar. Short by design — it exists
// to teach movement + co-op before real adventures get built.

const TIME_LIMIT = 60;
const ARENA = 11.5;
const PLAYER_BOUND = 10.5;
const SPIN_SPEED = 0.85;
const BAR_LEN = 6.2;

const GUMBALL_COLORS = ["#ff5a5f", "#ffd54a", "#2ec4b6", "#8338ec", "#ff9f1c", "#5c6bc0"];
const GUMBALLS: { x: number; z: number; color: string }[] = Array.from(
  { length: 12 },
  (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const radius = [3.2, 5.6, 7.9, 4.4, 6.7, 9.0][i % 6];
    return {
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      color: GUMBALL_COLORS[i % GUMBALL_COLORS.length],
    };
  },
);

type Status = "playing" | "won" | "lost";

const _mid = new Vector3();
const _tmp = new Vector3();
const CAM_OFFSET = new Vector3(0, 21, 16);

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
    camera.lookAt(_mid.x, 0.5, _mid.z);
  });
  return null;
}

function CandyArena() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[ARENA + 0.5, 48]} />
        <meshStandardMaterial color="#f9d5e5" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[ARENA - 0.4, ARENA + 0.1, 64]} />
        <meshStandardMaterial color="#d989b5" />
      </mesh>
      {/* candy-cane boundary posts */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * (ARENA + 0.2), 0, Math.sin(a) * (ARENA + 0.2)]}>
            <mesh position={[0, 0.6, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 1.2, 8]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#e84855" : "#f5f0e6"} />
            </mesh>
            <mesh position={[0, 1.28, 0]}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#f5f0e6" : "#e84855"} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Gumballs({
  collected,
  aRef,
  bRef,
  onCollect,
}: {
  collected: boolean[];
  aRef: MutableRefObject<Vector3>;
  bRef: MutableRefObject<Vector3>;
  onCollect: (i: number) => void;
}) {
  const grabbed = useRef<Set<number>>(new Set());
  const spinRef = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (spinRef.current) spinRef.current.rotation.y = t * 0.4;
    GUMBALLS.forEach((g, i) => {
      if (collected[i] || grabbed.current.has(i)) return;
      const da = Math.hypot(aRef.current.x - g.x, aRef.current.z - g.z);
      const db = Math.hypot(bRef.current.x - g.x, bRef.current.z - g.z);
      if (Math.min(da, db) < 0.8) {
        grabbed.current.add(i);
        onCollect(i);
        audio.pickup();
      }
    });
  });

  return (
    <group>
      {GUMBALLS.map((g, i) =>
        collected[i] ? null : (
          <group key={i} position={[g.x, 0, g.z]}>
            <mesh position={[0, 0.32, 0]} castShadow>
              <sphereGeometry args={[0.26, 16, 16]} />
              <meshStandardMaterial
                color={g.color}
                emissive={g.color}
                emissiveIntensity={0.25}
              />
            </mesh>
          </group>
        ),
      )}
      {/* central gumball machine spinner mount */}
      <group ref={spinRef}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.26, 1.1, 12]} />
          <meshStandardMaterial color="#c0392b" />
        </mesh>
        <mesh position={[0, 1.35, 0]} castShadow>
          <sphereGeometry args={[0.42, 18, 18]} />
          <meshStandardMaterial color="#bfe8ff" transparent opacity={0.55} />
        </mesh>
      </group>
    </group>
  );
}

const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

function TaffySpinner({
  playerRefs,
  stunRefs,
  impulseRefs,
  active,
}: {
  playerRefs: MutableRefObject<Vector3>[];
  stunRefs: MutableRefObject<number>[];
  impulseRefs: MutableRefObject<Vector3>[];
  active: boolean;
}) {
  const bar = useRef<Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const theta = t * SPIN_SPEED;
    if (bar.current) bar.current.rotation.y = -theta;
    if (!active) return;

    playerRefs.forEach((pRef, i) => {
      const p = pRef.current;
      const r = Math.hypot(p.x, p.z);
      if (r < 0.9 || r > BAR_LEN + 0.3) return;
      if (t < stunRefs[i].current) return; // already stunned
      const playerAngle = Math.atan2(p.z, p.x);
      const halfWidth = Math.max(0.07, 0.42 / r);
      if (angDiff(playerAngle, theta) < halfWidth) {
        stunRefs[i].current = t + 1.4;
        // radial knockback
        const push = 1.1;
        impulseRefs[i].current.set((p.x / r) * push, 0, (p.z / r) * push);
        audio.bonk();
      }
    });
  });

  return (
    <group ref={bar}>
      <mesh position={[BAR_LEN / 2 + 0.6, 0.38, 0]} castShadow>
        <boxGeometry args={[BAR_LEN, 0.22, 0.22]} />
        <meshStandardMaterial color="#ff7bac" />
      </mesh>
      <mesh position={[BAR_LEN + 0.6, 0.38, 0]}>
        <sphereGeometry args={[0.3, 14, 14]} />
        <meshStandardMaterial color="#e84855" />
      </mesh>
    </group>
  );
}

function GameClock({
  running,
  onSecond,
  onTimeout,
}: {
  running: boolean;
  onSecond: (secondsLeft: number) => void;
  onTimeout: () => void;
}) {
  const start = useRef<number | null>(null);
  const lastWhole = useRef(TIME_LIMIT);
  const fired = useRef(false);

  useFrame((state) => {
    if (!running) return;
    if (start.current === null) start.current = state.clock.elapsedTime;
    const left = Math.max(0, TIME_LIMIT - (state.clock.elapsedTime - start.current));
    const whole = Math.ceil(left);
    if (whole !== lastWhole.current) {
      lastWhole.current = whole;
      onSecond(whole);
    }
    if (left <= 0 && !fired.current) {
      fired.current = true;
      onTimeout();
    }
  });
  return null;
}

export default function AdventureScene() {
  const p1 = useGameStore((s) => s.p1);
  const p2 = useGameStore((s) => s.p2);
  const finishAdventure = useGameStore((s) => s.finishAdventure);

  const posA = useRef(new Vector3(-1.5, 0, 4));
  const posB = useRef(new Vector3(1.5, 0, 4));
  const stunA = useRef(0);
  const stunB = useRef(0);
  const impA = useRef(new Vector3());
  const impB = useRef(new Vector3());

  const [collected, setCollected] = useState<boolean[]>(() =>
    Array(GUMBALLS.length).fill(false),
  );
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [status, setStatus] = useState<Status>("playing");
  const soundPlayed = useRef(false);

  const count = collected.filter(Boolean).length;

  useEffect(() => {
    if (count === GUMBALLS.length && status === "playing") setStatus("won");
  }, [count, status]);

  useEffect(() => {
    if (status === "playing" || soundPlayed.current) return;
    soundPlayed.current = true;
    if (status === "won") audio.fanfare();
    else audio.fail();
  }, [status]);

  function handleCollect(i: number) {
    setCollected((prev) => {
      const next = prev.slice();
      next[i] = true;
      return next;
    });
  }

  const playing = status === "playing";

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas shadows camera={{ position: [0, 21, 20], fov: 45 }}>
        <color attach="background" args={["#1a0f2e"]} />
        <fog attach="fog" args={["#1a0f2e", 26, 55]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 18, 8]} intensity={1.0} castShadow />
        <pointLight position={[0, 10, 0]} intensity={24} distance={34} color="#ffd9ec" />

        <CandyArena />
        <Gumballs collected={collected} aRef={posA} bRef={posB} onCollect={handleCollect} />
        <TaffySpinner
          playerRefs={[posA, posB]}
          stunRefs={[stunA, stunB]}
          impulseRefs={[impA, impB]}
          active={playing}
        />

        <ControlledPlayer
          appearance={p1}
          keymap={WASD}
          start={[-1.5, 4]}
          bound={PLAYER_BOUND}
          posRef={posA}
          stunRef={stunA}
          impulseRef={impA}
          frozen={!playing}
        />
        <ControlledPlayer
          appearance={p2}
          keymap={ARROWS}
          start={[1.5, 4]}
          bound={PLAYER_BOUND}
          posRef={posB}
          stunRef={stunB}
          impulseRef={impB}
          frozen={!playing}
        />

        <MidpointCamera aRef={posA} bRef={posB} />
        <GameClock
          running={playing}
          onSecond={setTimeLeft}
          onTimeout={() => setStatus((s) => (s === "playing" ? "lost" : s))}
        />
      </Canvas>

      {/* HUD */}
      <div
        style={{
          position: "absolute",
          top: 18,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          gap: 16,
          padding: "10px 22px",
          borderRadius: 12,
          background: "#00000066",
          border: "1px solid #ffffff22",
          color: "white",
          fontFamily: "system-ui, sans-serif",
          fontSize: 16,
          fontWeight: 600,
          pointerEvents: "none",
        }}
      >
        <span>
          🍬 {count}/{GUMBALLS.length}
        </span>
        <span style={{ color: timeLeft <= 10 ? "#ff5a5f" : "white" }}>
          ⏱ 0:{String(timeLeft).padStart(2, "0")}
        </span>
      </div>

      {playing && (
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
          Grab every gumball before time runs out — dodge the taffy spinner!
        </div>
      )}

      {!playing && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#000000aa",
          }}
        >
          <div
            style={{
              maxWidth: 520,
              padding: "28px 36px",
              borderRadius: 16,
              background: "#1a1030f2",
              border: `1px solid ${status === "won" ? "#2ec4b666" : "#ff5a5f66"}`,
              color: "white",
              textAlign: "center",
              fontFamily: "system-ui, sans-serif",
            }}
          >
            <div style={{ fontSize: 30, fontWeight: 700, marginBottom: 10 }}>
              {status === "won" ? "SPLENDID! 🎪" : "TIME'S UP!"}
            </div>
            <div style={{ fontSize: 16, lineHeight: 1.5, marginBottom: 22, opacity: 0.9 }}>
              {status === "won"
                ? "Every gumball collected! Caine is beside himself with theatrical joy. Back to the tent for your bow!"
                : "The gumballs have bested you this time. Caine snaps his fingers and the tent reassembles around you..."}
            </div>
            <button
              onClick={() => {
                audio.click();
                finishAdventure(status === "won" ? "won" : "lost");
              }}
              style={{
                padding: "13px 28px",
                fontSize: 16,
                fontWeight: 600,
                borderRadius: 10,
                border: "none",
                background: status === "won" ? "#2ec4b6" : "#ff5a5f",
                color: status === "won" ? "#0a2a26" : "white",
                cursor: "pointer",
              }}
            >
              Return to the tent
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
