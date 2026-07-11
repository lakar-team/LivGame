import { useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, Group, Mesh, Vector3 } from "three";
import ControlledPlayer, { WASD, ARROWS } from "../components/ControlledPlayer";
import { useGameStore } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";
import type { AdventureConfig } from "../adventures";

// Config-driven co-op adventure arena. The `objective` decides the game:
//  - collect: grab every item before the timer
//  - survive: last out the timer with hearts to spare (getting hit costs one)
//  - charge:  both players hold the two beacons together to fill the crystal
// The `hazard` (spinner / orbiters / roamers) is shared across all objectives.

const ARENA = 11.5;
const PLAYER_BOUND = 10.5;
const PADS: [number, number][] = [
  [-4.6, 0],
  [4.6, 0],
];

type Status = "playing" | "won" | "lost";

const _mid = new Vector3();
const _tmp = new Vector3();
const CAM_OFFSET = new Vector3(0, 21, 16);

const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
};

// Returns true when a fresh hit lands (player wasn't already stunned).
function applyHit(
  pRef: MutableRefObject<Vector3>,
  stunRef: MutableRefObject<number>,
  impRef: MutableRefObject<Vector3>,
  fromX: number,
  fromZ: number,
  now: number,
): boolean {
  if (now < stunRef.current) return false;
  const dx = pRef.current.x - fromX;
  const dz = pRef.current.z - fromZ;
  const d = Math.hypot(dx, dz) || 1;
  impRef.current.set((dx / d) * 0.95, 0, (dz / d) * 0.95);
  stunRef.current = now + 1.3;
  audio.bonk();
  return true;
}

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

function Arena({ config }: { config: AdventureConfig }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[ARENA + 0.5, 48]} />
        <meshStandardMaterial color={config.arenaColor} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[ARENA - 0.4, ARENA + 0.1, 64]} />
        <meshStandardMaterial color={config.ringColor} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * (ARENA + 0.2), 0, Math.sin(a) * (ARENA + 0.2)]}>
            <mesh position={[0, 0.6, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 1.2, 8]} />
              <meshStandardMaterial color={i % 2 === 0 ? config.postA : config.postB} />
            </mesh>
            <mesh position={[0, 1.28, 0]}>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color={i % 2 === 0 ? config.postB : config.postA} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

interface Item {
  x: number;
  z: number;
  color: string;
}

function Collectibles({
  items,
  collected,
  emissive,
  aRef,
  bRef,
  onCollect,
}: {
  items: Item[];
  collected: boolean[];
  emissive: string;
  aRef: MutableRefObject<Vector3>;
  bRef: MutableRefObject<Vector3>;
  onCollect: (i: number) => void;
}) {
  const grabbed = useRef<Set<number>>(new Set());
  useFrame(() => {
    items.forEach((g, i) => {
      if (collected[i] || grabbed.current.has(i)) return;
      const da = Math.hypot(aRef.current.x - g.x, aRef.current.z - g.z);
      const db = Math.hypot(bRef.current.x - g.x, bRef.current.z - g.z);
      if (Math.min(da, db) < 0.85) {
        grabbed.current.add(i);
        onCollect(i);
        audio.pickup();
      }
    });
  });
  return (
    <group>
      {items.map((g, i) =>
        collected[i] ? null : (
          <mesh key={i} position={[g.x, 0.32, g.z]} castShadow>
            <sphereGeometry args={[0.26, 16, 16]} />
            <meshStandardMaterial color={g.color} emissive={emissive} emissiveIntensity={0.3} />
          </mesh>
        ),
      )}
    </group>
  );
}

interface HazardProps {
  config: AdventureConfig;
  playerRefs: MutableRefObject<Vector3>[];
  stunRefs: MutableRefObject<number>[];
  impulseRefs: MutableRefObject<Vector3>[];
  active: boolean;
  onHit?: (playerIndex: number) => void;
}

function Spinners({ config, playerRefs, stunRefs, impulseRefs, active, onHit }: HazardProps) {
  const h = config.hazard as Extract<AdventureConfig["hazard"], { type: "spinner" }>;
  const grp = useRef<Group>(null);
  const step = (Math.PI * 2) / h.count;
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const theta = t * h.speed;
    if (grp.current) grp.current.rotation.y = -theta;
    if (!active) return;
    for (let b = 0; b < h.count; b++) {
      const barAngle = -theta + b * step;
      playerRefs.forEach((pRef, i) => {
        const p = pRef.current;
        const r = Math.hypot(p.x, p.z);
        if (r < 0.9 || r > h.length + 0.4) return;
        const pa = Math.atan2(p.z, p.x);
        const hw = Math.max(0.07, 0.4 / r);
        if (angDiff(pa, barAngle) < hw && applyHit(pRef, stunRefs[i], impulseRefs[i], 0, 0, t))
          onHit?.(i);
      });
    }
  });
  return (
    <group ref={grp}>
      {Array.from({ length: h.count }, (_, b) => (
        <group key={b} rotation={[0, b * step, 0]}>
          <mesh position={[h.length / 2 + 0.6, 0.38, 0]} castShadow>
            <boxGeometry args={[h.length, 0.22, 0.22]} />
            <meshStandardMaterial color={config.hazardColor} />
          </mesh>
          <mesh position={[h.length + 0.6, 0.38, 0]}>
            <sphereGeometry args={[0.3, 14, 14]} />
            <meshStandardMaterial color={config.hazardAccent} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.28, 1.1, 12]} />
        <meshStandardMaterial color={config.hazardAccent} />
      </mesh>
    </group>
  );
}

function Orbiters({ config, playerRefs, stunRefs, impulseRefs, active, onHit }: HazardProps) {
  const h = config.hazard as Extract<AdventureConfig["hazard"], { type: "orbiters" }>;
  const refs = useRef<Mesh[]>([]);
  const step = (Math.PI * 2) / h.count;
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let k = 0; k < h.count; k++) {
      const a = t * h.speed + k * step;
      const x = Math.cos(a) * h.radius;
      const z = Math.sin(a) * h.radius;
      const m = refs.current[k];
      if (m) m.position.set(x, 0.4, z);
      if (!active) continue;
      playerRefs.forEach((pRef, i) => {
        const p = pRef.current;
        if (
          Math.hypot(p.x - x, p.z - z) < h.size + 0.5 &&
          applyHit(pRef, stunRefs[i], impulseRefs[i], x, z, t)
        )
          onHit?.(i);
      });
    }
  });
  return (
    <group>
      {Array.from({ length: h.count }, (_, k) => (
        <mesh
          key={k}
          ref={(el) => {
            if (el) refs.current[k] = el;
          }}
          castShadow
        >
          <sphereGeometry args={[h.size, 16, 16]} />
          <meshStandardMaterial
            color={config.hazardColor}
            emissive={config.hazardAccent}
            emissiveIntensity={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}

function Roamers({ config, playerRefs, stunRefs, impulseRefs, active, onHit }: HazardProps) {
  const h = config.hazard as Extract<AdventureConfig["hazard"], { type: "roamers" }>;
  const refs = useRef<Mesh[]>([]);
  const balls = useRef(
    Array.from({ length: h.count }, (_, k) => {
      const a = k * 2.4;
      return {
        x: Math.cos(a) * 4,
        z: Math.sin(a) * 4,
        vx: Math.cos(a * 1.7) * h.speed,
        vz: Math.sin(a * 1.7) * h.speed,
      };
    }),
  );
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const bound = PLAYER_BOUND - h.size;
    balls.current.forEach((o, k) => {
      if (active) {
        o.x += o.vx * dt;
        o.z += o.vz * dt;
      }
      const r = Math.hypot(o.x, o.z);
      if (r > bound) {
        const nx = o.x / r;
        const nz = o.z / r;
        const dot = o.vx * nx + o.vz * nz;
        o.vx -= 2 * dot * nx;
        o.vz -= 2 * dot * nz;
        o.x = nx * bound;
        o.z = nz * bound;
      }
      const m = refs.current[k];
      if (m) m.position.set(o.x, 0.4, o.z);
      if (!active) return;
      playerRefs.forEach((pRef, i) => {
        const p = pRef.current;
        if (
          Math.hypot(p.x - o.x, p.z - o.z) < h.size + 0.5 &&
          applyHit(pRef, stunRefs[i], impulseRefs[i], o.x, o.z, t)
        )
          onHit?.(i);
      });
    });
  });
  return (
    <group>
      {Array.from({ length: h.count }, (_, k) => (
        <mesh
          key={k}
          ref={(el) => {
            if (el) refs.current[k] = el;
          }}
          castShadow
        >
          <sphereGeometry args={[h.size, 16, 16]} />
          <meshStandardMaterial
            color={config.hazardColor}
            emissive={config.hazardAccent}
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}
    </group>
  );
}

function Hazard(props: HazardProps) {
  const type = props.config.hazard.type;
  if (type === "spinner") return <Spinners {...props} />;
  if (type === "orbiters") return <Orbiters {...props} />;
  return <Roamers {...props} />;
}

// Charge objective: both beacons must be occupied for the crystal to fill.
function Charger({
  config,
  playerRefs,
  active,
  onProgress,
  onComplete,
}: {
  config: AdventureConfig;
  playerRefs: MutableRefObject<Vector3>[];
  active: boolean;
  onProgress: (pct: number) => void;
  onComplete: () => void;
}) {
  const charge = useRef(0);
  const lastInt = useRef(0);
  const done = useRef(false);
  const fillGroup = useRef<Group>(null);
  const glows = useRef<Mesh[]>([]);
  const rate = 100 / (config.chargeSeconds ?? 8);

  useFrame((_, dt) => {
    let all = true;
    PADS.forEach((pad, k) => {
      const occ = playerRefs.some(
        (p) => Math.hypot(p.current.x - pad[0], p.current.z - pad[1]) < 1.25,
      );
      const g = glows.current[k];
      if (g) g.visible = occ;
      if (!occ) all = false;
    });
    if (active && all) charge.current = Math.min(100, charge.current + rate * dt);
    const pct = Math.floor(charge.current);
    if (pct !== lastInt.current) {
      lastInt.current = pct;
      onProgress(pct);
    }
    if (fillGroup.current) fillGroup.current.scale.y = Math.max(0.001, charge.current / 100);
    if (active && charge.current >= 100 && !done.current) {
      done.current = true;
      audio.pickup();
      onComplete();
    }
  });

  return (
    <group>
      {PADS.map((pad, k) => (
        <group key={k} position={[pad[0], 0, pad[1]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.9, 1.25, 24]} />
            <meshStandardMaterial color={config.hazardAccent} />
          </mesh>
          <mesh
            ref={(el) => {
              if (el) glows.current[k] = el;
            }}
            position={[0, 0.2, 0]}
          >
            <cylinderGeometry args={[0.9, 0.9, 0.4, 24]} />
            <meshStandardMaterial
              color={config.postA}
              emissive={config.postA}
              emissiveIntensity={0.9}
              transparent
              opacity={0.45}
            />
          </mesh>
        </group>
      ))}
      {/* central crystal: translucent tube + rising fill */}
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.52, 0.52, 2.2, 16, 1, true]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.18} side={DoubleSide} />
      </mesh>
      <group ref={fillGroup}>
        <mesh position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.48, 0.48, 2.2, 16]} />
          <meshStandardMaterial
            color={config.postB}
            emissive={config.postB}
            emissiveIntensity={0.6}
          />
        </mesh>
      </group>
    </group>
  );
}

function GameClock({
  limit,
  running,
  onSecond,
  onTimeout,
}: {
  limit: number;
  running: boolean;
  onSecond: (secondsLeft: number) => void;
  onTimeout: () => void;
}) {
  const start = useRef<number | null>(null);
  const lastWhole = useRef(limit);
  const fired = useRef(false);
  useFrame((state) => {
    if (!running) return;
    if (start.current === null) start.current = state.clock.elapsedTime;
    const left = Math.max(0, limit - (state.clock.elapsedTime - start.current));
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
  const config = useGameStore((s) => s.currentAdventure);
  const finishAdventure = useGameStore((s) => s.finishAdventure);

  const posA = useRef(new Vector3(-1.5, 0, 4));
  const posB = useRef(new Vector3(1.5, 0, 4));
  const stunA = useRef(0);
  const stunB = useRef(0);
  const impA = useRef(new Vector3());
  const impB = useRef(new Vector3());

  const items = useMemo<Item[]>(() => {
    if (config.objective !== "collect") return [];
    const total = config.count ?? 0;
    return Array.from({ length: total }, (_, i) => {
      const angle = i * 2.399963; // golden angle → even spread
      const radius = 2.6 + (i % 5) * 1.65;
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        color: (config.collectibleColors ?? ["#ffffff"])[
          i % (config.collectibleColors?.length ?? 1)
        ],
      };
    });
  }, [config]);

  const [collected, setCollected] = useState<boolean[]>(() =>
    Array(config.count ?? 0).fill(false),
  );
  const [timeLeft, setTimeLeft] = useState(config.timeLimit);
  const [hearts, setHearts] = useState(config.hearts ?? 0);
  const [chargePct, setChargePct] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const heartsRef = useRef(config.hearts ?? 0);
  const soundPlayed = useRef(false);

  const collectedCount = collected.filter(Boolean).length;

  // collect win
  useEffect(() => {
    if (
      config.objective === "collect" &&
      status === "playing" &&
      collectedCount === (config.count ?? 0)
    )
      setStatus("won");
  }, [collectedCount, status, config]);

  // win/lose stingers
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

  function handleHit() {
    if (config.objective !== "survive") return;
    heartsRef.current -= 1;
    setHearts(Math.max(0, heartsRef.current));
    if (heartsRef.current <= 0) setStatus((s) => (s === "playing" ? "lost" : s));
  }

  function handleTimeout() {
    // survive: reaching 0 is a WIN; everything else is a loss.
    setStatus((s) =>
      s !== "playing" ? s : config.objective === "survive" ? "won" : "lost",
    );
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

        <Arena config={config} />

        {config.objective === "collect" && (
          <Collectibles
            items={items}
            collected={collected}
            emissive={config.collectibleEmissive ?? "#ffffff"}
            aRef={posA}
            bRef={posB}
            onCollect={handleCollect}
          />
        )}
        {config.objective === "charge" && (
          <Charger
            config={config}
            playerRefs={[posA, posB]}
            active={playing}
            onProgress={setChargePct}
            onComplete={() => setStatus((s) => (s === "playing" ? "won" : s))}
          />
        )}

        <Hazard
          config={config}
          playerRefs={[posA, posB]}
          stunRefs={[stunA, stunB]}
          impulseRefs={[impA, impB]}
          active={playing}
          onHit={handleHit}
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
          limit={config.timeLimit}
          running={playing}
          onSecond={setTimeLeft}
          onTimeout={handleTimeout}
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
          flexDirection: "column",
          alignItems: "center",
          gap: 4,
          padding: "8px 22px",
          borderRadius: 12,
          background: "#00000066",
          border: "1px solid #ffffff22",
          color: "white",
          fontFamily: "system-ui, sans-serif",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: 13, opacity: 0.8 }}>{config.title}</div>
        <div style={{ display: "flex", gap: 16, fontSize: 16, fontWeight: 600 }}>
          {config.objective === "collect" && (
            <span>
              {config.emoji} {collectedCount}/{config.count}
            </span>
          )}
          {config.objective === "survive" && (
            <span>{hearts > 0 ? "❤️".repeat(hearts) : "💀"}</span>
          )}
          {config.objective === "charge" && <span>⚡ {chargePct}%</span>}
          <span style={{ color: timeLeft <= 10 ? "#ff5a5f" : "white" }}>
            ⏱ 0:{String(timeLeft).padStart(2, "0")}
          </span>
        </div>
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
          {config.objective === "collect" &&
            `Collect every ${(config.collectibleName ?? "item").replace(/s$/, "")} before time runs out — dodge the hazard!`}
          {config.objective === "survive" &&
            "Survive until the whistle — don't lose all your hearts!"}
          {config.objective === "charge" &&
            "Both players: stand on the beacons together to charge the crystal!"}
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
              {status === "won" ? "SPLENDID! 🎪" : "OH DEAR..."}
            </div>
            <div style={{ fontSize: 16, lineHeight: 1.5, marginBottom: 22, opacity: 0.9 }}>
              {status === "won"
                ? "Bravo! Caine is beside himself with theatrical joy. Back to the tent for your bow!"
                : "Not this time. Caine snaps his fingers and the tent reassembles around you..."}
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
