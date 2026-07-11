import { useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject, ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Vector3 } from "three";
import CircusTent from "../components/CircusTent";
import Caine from "../components/Caine";
import ControlledPlayer, { WASD, ARROWS } from "../components/ControlledPlayer";
import { IdleNPC, Ragatha, Jax, Gangle, Zooble, Kinger, Bubble } from "../components/CastNPCs";
import PlayerModel from "../components/PlayerModel";
import { useGameStore } from "../state/gameStore";
import type { CharacterAppearance } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";

// Pomni appears once the players have won 5 adventures. She's a jester like
// them — a fellow human arrival who's forgotten her real name.
const POMNI_APPEARANCE: CharacterAppearance = {
  name: "Pomni",
  headColor: "#f2ede4",
  primaryColor: "#e0454f",
  accentColor: "#3a6bd8",
  hair: "bald",
  hairColor: "#000000",
  hat: "jester",
  outfit: "jester",
  face: "anxious",
};
const POMNI_UNLOCK = 5;

const BOUND = 8.6;
const CAM_OFFSET = new Vector3(0, 17, 14);
const TALK_RADIUS = 3.0;
const _mid = new Vector3();
const _tmp = new Vector3();

interface NpcDef {
  id: string;
  name: string;
  pos: [number, number, number];
  labelHeight: number;
  node: ReactNode;
  lines: string[];
}

const CAINE_POS: [number, number, number] = [5, 0, -2];

const NPCS: NpcDef[] = [
  {
    id: "ragatha",
    name: "Ragatha",
    pos: [-3.5, 0, -5],
    labelHeight: 2.3,
    node: <Ragatha />,
    lines: [
      "Oh, hello! Don't mind the stitching — I'm holding together just fine.",
      "Caine means well. Mostly. Usually. Some of the time.",
      "If an adventure gets scary, just... don't look down. Or back. Or ahead.",
    ],
  },
  {
    id: "jax",
    name: "Jax",
    pos: [3, 0, -6],
    labelHeight: 2.9,
    node: <Jax />,
    lines: [
      "Fresh meat! I mean — welcome, welcome, ha!",
      "Rules? There are no rules here, pals. That's the fun part.",
      "Try not to embarrass yourselves out there. I'll be watching. And laughing.",
    ],
  },
  {
    id: "gangle",
    name: "Gangle",
    pos: [-6.2, 0, 0.5],
    labelHeight: 2.4,
    node: <Gangle />,
    lines: [
      "P-please be careful out there, the adventures can be a LOT...",
      "Is my mask on straight? It always feels crooked to me.",
      "I do comedy, technically. It's, um... it's not going great.",
    ],
  },
  {
    id: "zooble",
    name: "Zooble",
    pos: [-4.5, 0, 4.8],
    labelHeight: 2.2,
    node: <Zooble />,
    lines: [
      "Ugh, more newbies. Whatever. Have fun, I guess.",
      "Don't let Caine rope you into anything TOO weird. Good luck with that.",
      "I'm not built for this. Literally. Look at me.",
    ],
  },
  {
    id: "kinger",
    name: "Kinger",
    pos: [4.6, 0, 4.2],
    labelHeight: 2.2,
    node: <Kinger />,
    lines: [
      "Have you seen my— oh. Oh, never mind. Hello there!",
      "In chess, the king moves just one square. I relate to that deeply.",
      "Queenie would have liked you two. She liked most people.",
    ],
  },
];

const POMNI: NpcDef = {
  id: "pomni",
  name: "Pomni",
  pos: [1.5, 0, 6.5],
  labelHeight: 2.6,
  node: <PlayerModel appearance={POMNI_APPEARANCE} />,
  lines: [
    "I... I can't even remember my real name. Caine just started calling me 'Pomni', so... I suppose that's me now.",
    "You two still remember your names, don't you? Hold onto them. Tightly.",
    "Pomni. It isn't really mine. But it's what I've got left, so — hello.",
  ],
};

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

// Reports the id of the nearest interactable within range to either player,
// firing only when the nearest target changes.
function NearestWatcher({
  aRef,
  bRef,
  targets,
  radius,
  onChange,
}: {
  aRef: MutableRefObject<Vector3>;
  bRef: MutableRefObject<Vector3>;
  targets: { id: string; pos: Vector3 }[];
  radius: number;
  onChange: (id: string | null) => void;
}) {
  const current = useRef<string | null>(null);
  useFrame(() => {
    let bestId: string | null = null;
    let best = radius;
    for (const t of targets) {
      const d = Math.min(aRef.current.distanceTo(t.pos), bRef.current.distanceTo(t.pos));
      if (d < best) {
        best = d;
        bestId = t.id;
      }
    }
    if (bestId !== current.current) {
      current.current = bestId;
      onChange(bestId);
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
  const currentAdventure = useGameStore((s) => s.currentAdventure);
  const rollAdventure = useGameStore((s) => s.rollAdventure);
  const lastAdventureResult = useGameStore((s) => s.lastAdventureResult);
  const clearAdventureResult = useGameStore((s) => s.clearAdventureResult);

  const posA = useRef(new Vector3(-1.2, 0, 3));
  const posB = useRef(new Vector3(1.2, 0, 3));

  const [nearId, setNearId] = useState<string | null>(null);
  const [talkingId, setTalkingId] = useState<string | null>(null);
  const [npcLine, setNpcLine] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const nearRef = useRef<string | null>(null);
  const talkingRef = useRef<string | null>(null);

  const pomniHere = adventuresWon >= POMNI_UNLOCK;
  const npcs = useMemo(() => (pomniHere ? [...NPCS, POMNI] : NPCS), [pomniHere]);

  const targets = useMemo(
    () => [
      { id: "caine", pos: new Vector3(...CAINE_POS) },
      ...npcs.map((n) => ({ id: n.id, pos: new Vector3(...n.pos) })),
    ],
    [npcs],
  );

  const nearName =
    nearId === "caine" ? "Caine" : npcs.find((n) => n.id === nearId)?.name ?? "";
  const talkingNpc = npcs.find((n) => n.id === talkingId) ?? null;

  useEffect(() => {
    if (!lastAdventureResult) return;
    const justMetPomni = lastAdventureResult === "won" && adventuresWon === POMNI_UNLOCK;
    setBanner(
      justMetPomni
        ? "CAINE: Five shows down! Oh — a new face lingers by the entrance. Do introduce yourselves!"
        : lastAdventureResult === "won"
          ? "CAINE: A splendid show! The crowd goes mild!"
          : "CAINE: Back so soon? No matter — there's always another!",
    );
    clearAdventureResult();
    const id = window.setTimeout(() => setBanner(null), 8000);
    return () => window.clearTimeout(id);
  }, [lastAdventureResult, clearAdventureResult, adventuresWon]);

  function closeDialogue() {
    talkingRef.current = null;
    setTalkingId(null);
  }

  function handleNearChange(id: string | null) {
    nearRef.current = id;
    setNearId(id);
    // Moving away from (or between) characters ends any current conversation.
    if (talkingRef.current && talkingRef.current !== id) closeDialogue();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === "e" && nearRef.current && !talkingRef.current) {
        const id = nearRef.current;
        talkingRef.current = id;
        setTalkingId(id);
        audio.caine();
        if (id === "caine") {
          rollAdventure();
        } else {
          const npc = npcs.find((n) => n.id === id);
          if (npc) setNpcLine(npc.lines[Math.floor(Math.random() * npc.lines.length)]);
        }
      } else if (key === "escape" && talkingRef.current) {
        audio.click();
        closeDialogue();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rollAdventure, npcs]);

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
        <group
          position={CAINE_POS}
          rotation={[0, faceCenter(CAINE_POS[0], CAINE_POS[2]), 0]}
        >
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

        {npcs.map((n) => (
          <IdleNPC
            key={n.id}
            position={n.pos}
            rotationY={faceCenter(n.pos[0], n.pos[2])}
            label={n.name}
            labelHeight={n.labelHeight}
          >
            {n.node}
          </IdleNPC>
        ))}

        {/* players */}
        <ControlledPlayer appearance={p1} keymap={WASD} start={[-1.2, 3]} bound={BOUND} posRef={posA} />
        <ControlledPlayer appearance={p2} keymap={ARROWS} start={[1.2, 3]} bound={BOUND} posRef={posB} />

        <MidpointCamera aRef={posA} bRef={posB} />
        <NearestWatcher
          aRef={posA}
          bRef={posB}
          targets={targets}
          radius={TALK_RADIUS}
          onChange={handleNearChange}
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

      {!talkingId && (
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
          {nearId ? (
            <span>
              Press <b>E</b> to talk to {nearName}
            </span>
          ) : (
            <span>
              <b>P1:</b> WASD · <b>P2:</b> Arrows · walk up to anyone and press <b>E</b>
            </span>
          )}
        </div>
      )}

      {/* Caine: offer a random adventure */}
      {talkingId === "caine" && (
        <div style={dialogueStyle("#ffd54a66")}>
          <div style={{ fontSize: 13, letterSpacing: 1, color: "#ffd54a", marginBottom: 6 }}>
            CAINE
          </div>
          <div style={{ fontSize: 15, opacity: 0.85, marginBottom: 4 }}>
            Today's adventure: <b>{currentAdventure.title}</b>
          </div>
          <div style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 18 }}>
            {currentAdventure.pitch}
          </div>
          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button
              onClick={() => {
                audio.click();
                rollAdventure();
              }}
              style={secondaryBtn}
            >
              Different one!
            </button>
            <button
              onClick={() => {
                audio.click();
                setPhase("adventure");
              }}
              style={primaryBtn}
            >
              Let's go!
            </button>
            <button
              onClick={() => {
                audio.click();
                closeDialogue();
              }}
              style={dangerBtn}
            >
              Not yet (Esc)
            </button>
          </div>
        </div>
      )}

      {/* Cast members: flavor chatter */}
      {talkingNpc && (
        <div style={dialogueStyle("#9b6bff66")}>
          <div style={{ fontSize: 13, letterSpacing: 1, color: "#c9b8ff", marginBottom: 6 }}>
            {talkingNpc.name.toUpperCase()}
          </div>
          <div style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 18 }}>{npcLine}</div>
          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
            <button
              onClick={() => {
                audio.caine();
                setNpcLine(
                  talkingNpc.lines[Math.floor(Math.random() * talkingNpc.lines.length)],
                );
              }}
              style={secondaryBtn}
            >
              Say more
            </button>
            <button
              onClick={() => {
                audio.click();
                closeDialogue();
              }}
              style={dangerBtn}
            >
              Bye (Esc)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function dialogueStyle(border: string): React.CSSProperties {
  return {
    position: "absolute",
    bottom: 40,
    left: "50%",
    transform: "translateX(-50%)",
    width: "min(620px, 90%)",
    padding: "20px 24px",
    borderRadius: 14,
    background: "#1a1030ee",
    border: `1px solid ${border}`,
    color: "white",
    fontFamily: "system-ui, sans-serif",
  };
}

const baseBtn: React.CSSProperties = {
  padding: "10px 18px",
  fontSize: 14,
  fontWeight: 600,
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
};
const primaryBtn: React.CSSProperties = { ...baseBtn, background: "#2ec4b6", color: "#0a2a26" };
const secondaryBtn: React.CSSProperties = {
  ...baseBtn,
  background: "#ffffff1a",
  color: "white",
  border: "1px solid #ffffff33",
};
const dangerBtn: React.CSSProperties = { ...baseBtn, background: "#ff5a5f", color: "white" };
