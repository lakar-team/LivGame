import { audio } from "../audio/AudioEngine";
import { useGameStore } from "../state/gameStore";

// Persistent audio toggle, rendered above every screen. Clicking it also
// counts as a user gesture, so it can unlock the audio context if needed.
export default function MuteButton() {
  const muted = useGameStore((s) => s.muted);
  const setMuted = useGameStore((s) => s.setMuted);

  function toggle() {
    const next = !muted;
    setMuted(next);
    audio.unlock();
    audio.setMuted(next);
    if (!next) audio.startMusic();
  }

  return (
    <button
      onClick={toggle}
      aria-label={muted ? "Unmute" : "Mute"}
      title={muted ? "Unmute" : "Mute"}
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 100,
        width: 40,
        height: 40,
        borderRadius: "50%",
        border: "1px solid #ffffff33",
        background: "#00000066",
        color: "white",
        fontSize: 18,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
