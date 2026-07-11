# Liv Game (Livgame)

A customizable-character co-op adventure game: the player falls out of a
black hole into a surreal circus world alongside a companion character
("Player 2"), landing among the Digital Circus cast. Personal, non-commercial
fan project — not monetized, not for public distribution.

## Stack

Vite + TypeScript + React, three.js via react-three-fiber + drei. Deploys to
Cloudflare Pages via GitHub auto-deploy from
[github.com/lakar-team/LivGame](https://github.com/lakar-team/LivGame).

## Operational constraints

- **Never run `npm install` (or any npm command) directly in this folder.**
  It's Google Drive-synced and Drive's virtual filesystem corrupts
  `node_modules`. Always use `.\build.ps1` — see [[livgame-build]] /
  BUILD.md for why and how. Same pattern as [[vtube-claude]] and
  [[ai-cad-claude]].
- Never push to the GitHub remote or run destructive git operations without
  checking first — this project is early-stage and the deploy is live.

## Game structure (early design, subject to change)

- Chapters correspond to Digital Circus episodes.
- Circus hub: free exploration; Caine periodically offers a randomized
  co-op adventure. Losing an adventure returns the player to the hub to
  wait for others.
- Player-customizable rooms; day/night cycle with a nightly dinner event
  (player chooses food); sky is half sun/half moon; amusement park adjacent
  to the circus. Multiplayer across a shared map.
- Multiplayer will need a backend beyond static Cloudflare Pages hosting
  (e.g. Cloudflare Workers + Durable Objects for realtime state) — not yet
  scaffolded, decide when networking work starts.

<!-- wiki-chain
id: livgame-claude
status: Major slice 2 built 2026-07-11: shared-keyboard 2-player co-op (P1 WASD / P2 arrows, midpoint camera), articulated customizable PlayerModel (hats/outfits/faces/colors, walk cycle) replacing old Character.tsx, accurate Caine (chattering denture head + floating eyes + navy tailcoat), full cast NPCs in hub (Ragatha/Jax/Gangle/Zooble/Kinger/Bubble in CastNPCs.tsx), creation screen with P1/P2 tabs + names for both, first adventure "Gumball Gauntlet" (AdventureScene.tsx: collect 12 gumballs in 60s, taffy-spinner stun hazard, win/lose -> hub with Caine banner). Procedural Web Audio (waltz loop + SFX incl. pickup/bonk/fanfare/fail), MuteButton. Dev-only window.gameStore handle in main.tsx for phase-jump smoke tests. Deferred: more adventures, multiplayer/networking, room customization, day/night+dinner, amusement park. NOTE: preview pane freezes rAF (animation/movement untestable there) — see [[livgame-verification-constraints]]; use window.gameStore to jump phases when smoke-testing.
updated: 2026-07-11
links: [ai-platforms-claude, vtube-claude, ai-cad-claude, project-aibo-claude]
-->
