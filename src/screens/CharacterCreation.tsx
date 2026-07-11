import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import PlayerModel from "../components/PlayerModel";
import { useGameStore } from "../state/gameStore";
import type { FaceId, HairId, HatId, OutfitId, PlayerId } from "../state/gameStore";
import { audio } from "../audio/AudioEngine";

const HEAD_COLORS = ["#f2c9a1", "#c68642", "#8d5524", "#ffe0bd", "#7bdff2", "#b07fe0"];
const BODY_COLORS = ["#ff5a5f", "#2ec4b6", "#5c6bc0", "#ffb703", "#8338ec", "#ef476f"];
const HAIR_COLORS = [
  "#1a1a1a",
  "#3b2412",
  "#6b4423",
  "#a86b32",
  "#d9a441",
  "#c8422e",
  "#d9d9d9",
  "#5c6bc0",
  "#ef476f",
  "#57cc7a",
];

const HAIRS: { id: HairId; label: string }[] = [
  { id: "bald", label: "Bald" },
  { id: "short", label: "Short" },
  { id: "long", label: "Long" },
  { id: "ponytail", label: "Ponytail" },
  { id: "bun", label: "Bun" },
  { id: "afro", label: "Afro" },
  { id: "mohawk", label: "Mohawk" },
  { id: "spiky", label: "Spiky" },
];

const HATS: { id: HatId; label: string }[] = [
  { id: "none", label: "None" },
  { id: "jester", label: "Jester" },
  { id: "tophat", label: "Top hat" },
  { id: "crown", label: "Crown" },
  { id: "bow", label: "Bow" },
];
const OUTFITS: { id: OutfitId; label: string }[] = [
  { id: "jester", label: "Jester" },
  { id: "suit", label: "Suit" },
  { id: "dress", label: "Dress" },
  { id: "overalls", label: "Overalls" },
];
const FACES: { id: FaceId; label: string }[] = [
  { id: "happy", label: "Happy" },
  { id: "anxious", label: "Anxious" },
  { id: "cool", label: "Cool" },
  { id: "cyclops", label: "Cyclops" },
];

function Turntable({ children, x }: { children: React.ReactNode; x: number }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.45;
  });
  return (
    <group position={[x, -1.0, 0]}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

function Swatches({
  colors,
  selected,
  onSelect,
  label,
}: {
  colors: string[];
  selected: string;
  onSelect: (color: string) => void;
  label: string;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 8 }}>
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => {
              audio.select();
              onSelect(c);
            }}
            aria-label={c}
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              background: c,
              border: selected === c ? "3px solid white" : "3px solid transparent",
              boxShadow: selected === c ? "0 0 0 2px rgba(255,255,255,0.3)" : "none",
              cursor: "pointer",
            }}
          />
        ))}
      </div>
    </div>
  );
}

function OptionRow<T extends string>({
  options,
  selected,
  onSelect,
  label,
}: {
  options: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
  label: string;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {options.map((o) => (
          <button
            key={o.id}
            onClick={() => {
              audio.select();
              onSelect(o.id);
            }}
            style={{
              padding: "6px 12px",
              fontSize: 13,
              borderRadius: 8,
              border: selected === o.id ? "1px solid white" : "1px solid #444",
              background: selected === o.id ? "#ffffff22" : "#1a1a26",
              color: "white",
              cursor: "pointer",
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function CharacterCreation() {
  const p1 = useGameStore((s) => s.p1);
  const p2 = useGameStore((s) => s.p2);
  const updateCharacter = useGameStore((s) => s.updateCharacter);
  const setPhase = useGameStore((s) => s.setPhase);
  const [tab, setTab] = useState<PlayerId>("p1");

  const active = tab === "p1" ? p1 : p2;
  const canStart = p1.name.trim().length > 0 && p2.name.trim().length > 0;

  function handleStart() {
    if (!canStart) return;
    audio.click();
    updateCharacter("p1", { name: p1.name.trim() });
    updateCharacter("p2", { name: p2.name.trim() });
    setPhase("intro");
  }

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "radial-gradient(circle at 50% 30%, #241a3a 0%, #0a0a12 70%)",
        color: "white",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ flex: "1 1 55%" }}>
        <Canvas camera={{ position: [0, 0.4, 4.6], fov: 45 }}>
          <color attach="background" args={["#0a0a12"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[3, 5, 4]} intensity={1.1} />
          <Turntable x={-1.0}>
            <PlayerModel appearance={p1} showName />
          </Turntable>
          <Turntable x={1.0}>
            <PlayerModel appearance={p2} showName />
          </Turntable>
        </Canvas>
      </div>

      <div
        style={{
          flex: "0 0 400px",
          padding: "28px 32px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <h1 style={{ fontSize: 26, marginBottom: 2 }}>Livgame</h1>
          <button
            onClick={() => {
              audio.click();
              setPhase("gallery");
            }}
            title="Preview every character model before playing"
            style={{
              padding: "7px 12px",
              fontSize: 12,
              borderRadius: 8,
              border: "1px solid #ffffff33",
              background: "#ffffff14",
              color: "white",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            🎭 Cast Gallery
          </button>
        </div>
        <p style={{ opacity: 0.7, marginBottom: 18, fontSize: 13 }}>
          Create both performers — one keyboard, two players
        </p>

        {/* player tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          {(["p1", "p2"] as PlayerId[]).map((id) => (
            <button
              key={id}
              onClick={() => {
                audio.click();
                setTab(id);
              }}
              style={{
                flex: 1,
                padding: "10px 0",
                fontSize: 14,
                fontWeight: 600,
                borderRadius: 10,
                border: tab === id ? "1px solid white" : "1px solid #444",
                background: tab === id ? "#ffffff22" : "#1a1a26",
                color: "white",
                cursor: "pointer",
              }}
            >
              {id === "p1" ? "Player 1 (WASD)" : "Player 2 (Arrows)"}
            </button>
          ))}
        </div>

        <label style={{ fontSize: 12, opacity: 0.75, marginBottom: 6, display: "block" }}>
          Name
        </label>
        <input
          value={active.name}
          onChange={(e) => updateCharacter(tab, { name: e.target.value })}
          maxLength={20}
          placeholder="Enter a name"
          style={{
            width: "100%",
            padding: "9px 12px",
            fontSize: 15,
            borderRadius: 8,
            border: "1px solid #444",
            background: "#1a1a26",
            color: "white",
            marginBottom: 16,
            boxSizing: "border-box",
          }}
        />

        <Swatches
          colors={HEAD_COLORS}
          selected={active.headColor}
          onSelect={(c) => updateCharacter(tab, { headColor: c })}
          label="Head"
        />
        <Swatches
          colors={BODY_COLORS}
          selected={active.primaryColor}
          onSelect={(c) => updateCharacter(tab, { primaryColor: c })}
          label="Primary color"
        />
        <Swatches
          colors={BODY_COLORS}
          selected={active.accentColor}
          onSelect={(c) => updateCharacter(tab, { accentColor: c })}
          label="Accent color"
        />
        <OptionRow
          options={HAIRS}
          selected={active.hair}
          onSelect={(id) => updateCharacter(tab, { hair: id })}
          label="Hair"
        />
        <Swatches
          colors={HAIR_COLORS}
          selected={active.hairColor}
          onSelect={(c) => updateCharacter(tab, { hairColor: c })}
          label="Hair color"
        />
        <OptionRow
          options={OUTFITS}
          selected={active.outfit}
          onSelect={(id) => updateCharacter(tab, { outfit: id })}
          label="Outfit"
        />
        <OptionRow
          options={HATS}
          selected={active.hat}
          onSelect={(id) => updateCharacter(tab, { hat: id })}
          label="Hat"
        />
        <OptionRow
          options={FACES}
          selected={active.face}
          onSelect={(id) => updateCharacter(tab, { face: id })}
          label="Face"
        />

        <button
          onClick={handleStart}
          disabled={!canStart}
          style={{
            marginTop: 8,
            padding: "13px 20px",
            fontSize: 16,
            fontWeight: 600,
            borderRadius: 10,
            border: "none",
            background: canStart ? "#ff5a5f" : "#333",
            color: "white",
            cursor: canStart ? "pointer" : "not-allowed",
          }}
        >
          Fall into the circus
        </button>
        {!canStart && (
          <div style={{ fontSize: 12, opacity: 0.6, marginTop: 8, textAlign: "center" }}>
            Both players need a name
          </div>
        )}
      </div>
    </div>
  );
}
