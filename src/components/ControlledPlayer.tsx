import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import PlayerModel from "./PlayerModel";
import { useKeyboard } from "../hooks/useKeyboard";
import type { CharacterAppearance } from "../state/gameStore";

// A keyboard-driven player for shared-keyboard co-op. P1 gets WASD, P2 the
// arrow keys — one keyboard, two jesters, like the couch games of old.
export interface KeyMap {
  up: string;
  down: string;
  left: string;
  right: string;
}

export const WASD: KeyMap = { up: "w", down: "s", left: "a", right: "d" };
export const ARROWS: KeyMap = {
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
};

export interface ControlledPlayerProps {
  appearance: CharacterAppearance;
  keymap: KeyMap;
  start: [number, number]; // x, z
  bound: number; // clamp radius around origin
  posRef: MutableRefObject<Vector3>;
  /** clock time (s) until which the player is stunned; written by hazards. */
  stunRef?: MutableRefObject<number>;
  /** one-shot knockback applied next frame; written by hazards. */
  impulseRef?: MutableRefObject<Vector3>;
  frozen?: boolean;
  speed?: number;
}

export default function ControlledPlayer({
  appearance,
  keymap,
  start,
  bound,
  posRef,
  stunRef,
  impulseRef,
  frozen = false,
  speed = 5,
}: ControlledPlayerProps) {
  const ref = useRef<Group>(null);
  const keys = useKeyboard();
  const speedRef = useRef(0);

  useFrame((state, dt) => {
    const grp = ref.current;
    if (!grp) return;
    const now = state.clock.elapsedTime;
    const stunned = stunRef ? now < stunRef.current : false;
    let moving = 0;

    if (!frozen && !stunned) {
      const k = keys.current;
      let dx = 0;
      let dz = 0;
      if (k[keymap.up]) dz -= 1;
      if (k[keymap.down]) dz += 1;
      if (k[keymap.left]) dx -= 1;
      if (k[keymap.right]) dx += 1;
      const len = Math.hypot(dx, dz);
      if (len > 0) {
        dx /= len;
        dz /= len;
        grp.position.x += dx * speed * dt;
        grp.position.z += dz * speed * dt;
        grp.rotation.y = Math.atan2(dx, dz);
        moving = speed;
      }
    }

    if (impulseRef && impulseRef.current.lengthSq() > 0) {
      grp.position.add(impulseRef.current);
      impulseRef.current.set(0, 0, 0);
    }

    const r = Math.hypot(grp.position.x, grp.position.z);
    if (r > bound) {
      grp.position.x *= bound / r;
      grp.position.z *= bound / r;
    }

    // stunned wobble
    grp.rotation.z = stunned ? Math.sin(now * 22) * 0.12 : 0;

    speedRef.current = moving;
    posRef.current.copy(grp.position);
  });

  return (
    <group ref={ref} position={[start[0], 0, start[1]]}>
      <PlayerModel appearance={appearance} speedRef={speedRef} showName />
    </group>
  );
}
