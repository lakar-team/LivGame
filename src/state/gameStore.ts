import { create } from "zustand";

export type GamePhase = "creation" | "intro" | "hub";

export interface CharacterAppearance {
  name: string;
  skinColor: string;
  outfitColor: string;
}

interface GameState {
  phase: GamePhase;
  character: CharacterAppearance;
  setPhase: (phase: GamePhase) => void;
  updateCharacter: (partial: Partial<CharacterAppearance>) => void;
}

export const DEFAULT_CHARACTER: CharacterAppearance = {
  name: "",
  skinColor: "#f2c9a1",
  outfitColor: "#ff5a5f",
};

export const useGameStore = create<GameState>((set) => ({
  phase: "creation",
  character: DEFAULT_CHARACTER,
  setPhase: (phase) => set({ phase }),
  updateCharacter: (partial) =>
    set((state) => ({ character: { ...state.character, ...partial } })),
}));
