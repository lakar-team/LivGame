import { useEffect } from "react";
import { useGameStore } from "./state/gameStore";
import { audio } from "./audio/AudioEngine";
import CharacterCreation from "./screens/CharacterCreation";
import IntroSequence from "./screens/IntroSequence";
import HubScene from "./screens/HubScene";
import AdventureScene from "./screens/AdventureScene";
import MuteButton from "./components/MuteButton";

export default function App() {
  const phase = useGameStore((s) => s.phase);

  // Browsers block audio until a user gesture; start it on the first one.
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      if (!useGameStore.getState().muted) audio.startMusic();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const screen =
    phase === "creation" ? (
      <CharacterCreation />
    ) : phase === "intro" ? (
      <IntroSequence />
    ) : phase === "adventure" ? (
      <AdventureScene />
    ) : (
      <HubScene />
    );

  return (
    <>
      {screen}
      <MuteButton />
    </>
  );
}
