import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { useGameStore } from "./state/gameStore";

// Dev-only: expose the store for console debugging / automated smoke tests
// (e.g. jumping straight to a phase without playing through).
if (import.meta.env.DEV) {
  (window as unknown as { gameStore: typeof useGameStore }).gameStore = useGameStore;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
