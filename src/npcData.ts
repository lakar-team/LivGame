import type { CharacterAppearance } from "./state/gameStore";

// Pomni appears once the players have won 5 adventures. She's a jester like
// them — a fellow human arrival who's forgotten her real name. Shared between
// HubScene (where she actually appears) and CastGallery (design preview).
export const POMNI_APPEARANCE: CharacterAppearance = {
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
export const POMNI_UNLOCK = 5;
