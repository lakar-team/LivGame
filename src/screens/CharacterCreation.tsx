import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import Character from "../components/Character";
import { useGameStore } from "../state/gameStore";

const SKIN_COLORS = ["#f2c9a1", "#c68642", "#8d5524", "#ffe0bd", "#e0ac69", "#7bdff2"];
const OUTFIT_COLORS = ["#ff5a5f", "#2ec4b6", "#5c6bc0", "#ffb703", "#8338ec", "#ef476f"];

function RotatingCharacter({ skinColor, outfitColor, name }: { skinColor: string; outfitColor: string; name: string }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.5;
  });
  return (
    <group ref={ref} position={[0, -1.05, 0]}>
      <Character skinColor={skinColor} outfitColor={outfitColor} name={name || undefined} />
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
    <div style={{ marginBottom: 20 }}>
      <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 8 }}>{label}</div>
      <div style={{ display: "flex", gap: 10 }}>
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onSelect(c)}
            aria-label={c}
            style={{
              width: 36,
              height: 36,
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

export default function CharacterCreation() {
  const character = useGameStore((s) => s.character);
  const updateCharacter = useGameStore((s) => s.updateCharacter);
  const setPhase = useGameStore((s) => s.setPhase);
  const [nameDraft, setNameDraft] = useState(character.name);

  const canStart = nameDraft.trim().length > 0;

  function handleStart() {
    if (!canStart) return;
    updateCharacter({ name: nameDraft.trim() });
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
        <Canvas camera={{ position: [0, 0.2, 4.3], fov: 45 }}>
          <color attach="background" args={["#0a0a12"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[3, 5, 4]} intensity={1.1} />
          <RotatingCharacter skinColor={character.skinColor} outfitColor={character.outfitColor} name={nameDraft} />
        </Canvas>
      </div>

      <div
        style={{
          flex: "0 0 380px",
          padding: "48px 40px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <h1 style={{ fontSize: 28, marginBottom: 4 }}>Livgame</h1>
        <p style={{ opacity: 0.7, marginBottom: 32, fontSize: 14 }}>Create your character</p>

        <label style={{ fontSize: 13, opacity: 0.8, marginBottom: 8, display: "block" }}>Name</label>
        <input
          value={nameDraft}
          onChange={(e) => setNameDraft(e.target.value)}
          maxLength={20}
          placeholder="Enter a name"
          style={{
            width: "100%",
            padding: "10px 12px",
            fontSize: 16,
            borderRadius: 8,
            border: "1px solid #444",
            background: "#1a1a26",
            color: "white",
            marginBottom: 24,
            boxSizing: "border-box",
          }}
        />

        <Swatches
          colors={SKIN_COLORS}
          selected={character.skinColor}
          onSelect={(c) => updateCharacter({ skinColor: c })}
          label="Skin tone"
        />
        <Swatches
          colors={OUTFIT_COLORS}
          selected={character.outfitColor}
          onSelect={(c) => updateCharacter({ outfitColor: c })}
          label="Outfit color"
        />

        <button
          onClick={handleStart}
          disabled={!canStart}
          style={{
            marginTop: 12,
            padding: "14px 20px",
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
      </div>
    </div>
  );
}
