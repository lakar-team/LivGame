import { useEffect } from "react";
import { useGameStore } from "./state/gameStore";
import { audio } from "./audio/AudioEngine";
import CharacterCreation from "./screens/CharacterCreation";
import CastGallery from "./screens/CastGallery";
import IntroSequence from "./screens/IntroSequence";
import HubScene from "./screens/HubScene";
import AdventureScene from "./screens/AdventureScene";
import MuteButton from "./components/MuteButton";

export default function App() {
  const phase = useGameStore((s) => s.phase);
  const adventureId = useGameStore((s) => s.currentAdventure.id);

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
    ) : phase === "gallery" ? (
      <CastGallery />
    ) : phase === "intro" ? (
      <IntroSequence />
    ) : phase === "adventure" ? (
      // key by adventure id so each new adventure mounts with fresh state
      <AdventureScene key={adventureId} />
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
