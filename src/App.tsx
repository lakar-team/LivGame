import { useGameStore } from "./state/gameStore";
import CharacterCreation from "./screens/CharacterCreation";
import IntroSequence from "./screens/IntroSequence";
import HubScene from "./screens/HubScene";

export default function App() {
  const phase = useGameStore((s) => s.phase);

  if (phase === "creation") return <CharacterCreation />;
  if (phase === "intro") return <IntroSequence />;
  return <HubScene />;
}
