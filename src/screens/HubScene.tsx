import { useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Group, Vector3 } from "three";
import CircusTent from "../components/CircusTent";
import Character from "../components/Character";
import Caine from "../components/Caine";
import { useKeyboard } from "../hooks/useKeyboard";
import { useGameStore } from "../state/gameStore";
import type { CharacterAppearance } from "../state/gameStore";

const PLAYER2: CharacterAppearance = {
  name: "Player 2",
  skinColor: "#ffe0bd",
  outfitColor: "#5c6bc0",
};

const BOUND = 8.6; // keep the player inside the performance ring
const SPEED = 5;
const CAM_OFFSET = new Vector3(0, 16, 13); // angled-down isometric view
const CAINE_POS = new Vector3(5, 0, -2);
const TALK_RADIUS = 3.2;
const _tmp = new Vector3();

function Player({
  appearance,
  posRef,
}: {
  appearance: CharacterAppearance;
  posRef: MutableRefObject<Vector3>;
}) {
  const ref = useRef<Group>(null);
  const keys = useKeyboard();

  useFrame((_, dt) => {
    const grp = ref.current;
    if (!grp) return;
    const k = keys.current;
    let dx = 0;
    let dz = 0;
    if (k["w"] || k["arrowup"]) dz -= 1;
    if (k["s"] || k["arrowdown"]) dz += 1;
    if (k["a"] || k["arrowleft"]) dx -= 1;
    if (k["d"] || k["arrowright"]) dx += 1;

    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
      grp.position.x += dx * SPEED * dt;
      grp.position.z += dz * SPEED * dt;
      const r = Math.hypot(grp.position.x, grp.position.z);
      if (r > BOUND) {
        grp.position.x *= BOUND / r;
        grp.position.z *= BOUND / r;
      }
      // face the direction of travel (+z is the character's forward)
      grp.rotation.y = Math.atan2(dx, dz);
    }
    posRef.current.copy(grp.position);
  });

  return (
    <group ref={ref} position={[0, 0, 3]}>
      <Character
        skinColor={appearance.skinColor}
        outfitColor={appearance.outfitColor}
        name={appearance.name || undefined}
      />
    </group>
  );
}

function FollowCamera({ posRef }: { posRef: MutableRefObject<Vector3> }) {
  const { camera } = useThree();
  useFrame(() => {
    const t = posRef.current;
    _tmp.set(t.x + CAM_OFFSET.x, CAM_OFFSET.y, t.z + CAM_OFFSET.z);
    camera.position.lerp(_tmp, 0.12);
    camera.lookAt(t.x, 1, t.z);
  });
  return null;
}

// Fires onChange only when the player crosses the interaction boundary, so we
// don't call setState every frame.
function ProximityWatcher({
  posRef,
  target,
  radius,
  onChange,
}: {
  posRef: MutableRefObject<Vector3>;
  target: Vector3;
  radius: number;
  onChange: (inside: boolean) => void;
}) {
  const inside = useRef(false);
  useFrame(() => {
    const now = posRef.current.distanceTo(target) < radius;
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
      {/* central stage podium — a landmark to orient around */}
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

export default function HubScene() {
  const character = useGameStore((s) => s.character);
  const posRef = useRef(new Vector3(0, 0, 3));

  const [inRange, setInRange] = useState(false);
  const [talking, setTalking] = useState(false);
  const inRangeRef = useRef(false);
  const talkingRef = useRef(false);

  function closeDialogue() {
    talkingRef.current = false;
    setTalking(false);
  }

  function handleRangeChange(inside: boolean) {
    inRangeRef.current = inside;
    setInRange(inside);
    if (!inside) closeDialogue(); // walking away ends the conversation
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === "e" && inRangeRef.current && !talkingRef.current) {
        talkingRef.current = true;
        setTalking(true);
      } else if (key === "escape" && talkingRef.current) {
        closeDialogue();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas shadows camera={{ position: [0, 16, 16], fov: 42 }}>
        <color attach="background" args={["#160c22"]} />
        <fog attach="fog" args={["#160c22", 20, 46]} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[8, 16, 8]} intensity={0.9} castShadow />
        <pointLight position={[0, 8, 0]} intensity={20} distance={26} color="#ffd9a0" />
        <CircusTent />
        <HubProps />

        {/* Caine, standing by (interaction point — no adventure system yet) */}
        <group position={[CAINE_POS.x, 0, CAINE_POS.z]}>
          <Caine />
          <Billboard position={[0, 3.1, 0]}>
            <Text
              fontSize={0.32}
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

        {/* companion who fell in with you, standing near the stage */}
        <group position={[-2.4, 0, 1]}>
          <Character
            skinColor={PLAYER2.skinColor}
            outfitColor={PLAYER2.outfitColor}
            name={PLAYER2.name}
          />
        </group>

        <Player appearance={character} posRef={posRef} />
        <FollowCamera posRef={posRef} />
        <ProximityWatcher
          posRef={posRef}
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
        <div style={{ fontSize: 15, fontWeight: 600 }}>{character.name || "Newcomer"}</div>
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
          The Circus Hub · Chapter 1
        </div>
      </div>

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
          }}
        >
          {inRange ? (
            <span>
              Press <b>E</b> to talk to Caine
            </span>
          ) : (
            "WASD / arrow keys to explore"
          )}
        </div>
      )}

      {/* Caine dialogue (placeholder — the adventure system comes later) */}
      {talking && (
        <div
          style={{
            position: "absolute",
            bottom: 40,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(600px, 90%)",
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
            Ahh, settling in nicely, {character.name || "newcomer"}? Marvellous! Soon I'll
            conjure up a grand <em>adventure</em> for you and the others — but it's not quite
            ready. For now: explore, mingle, and do try not to get abstracted!
          </div>
          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button
              disabled
              title="Coming in a later update"
              style={{
                padding: "10px 18px",
                fontSize: 14,
                borderRadius: 8,
                border: "1px solid #ffffff22",
                background: "#ffffff11",
                color: "#ffffff66",
                cursor: "not-allowed",
              }}
            >
              Start an adventure (soon)
            </button>
            <button
              onClick={closeDialogue}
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
              Close (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
