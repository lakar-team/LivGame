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
status: First playable slice built 2026-07-11 (scaffold pushed & live on Cloudflare). Phases creation->intro->hub via zustand. Series-accurate procedural characters (jester player/Player 2, floating Caine). Intro = fall-from-black-hole cutscene. Top-down/iso walkable hub (WASD, bounded) with Caine proximity "press E" placeholder dialogue. Deferred: adventure/mini-game loop, multiplayer, room customization, day/night+dinner, amusement park. NOTE: character+intro+hub work built but NOT yet pushed (commit pending user OK); embedded preview pane freezes rAF so animation/movement unverified by Claude — see [[livgame-verification-constraints]].
updated: 2026-07-11
links: [ai-platforms-claude, vtube-claude, ai-cad-claude, project-aibo-claude]
-->
