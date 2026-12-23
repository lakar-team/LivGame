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

## Site structure

The site is a lobby of games (see README "Site layout"): `/` lobby, `/circus/`
Livgame, `/longshot/` a sniper game in `src/longshot/`, `/demon-hunter/` a plain-HTML game from `lakar-team/demon_hunter`,
each with its own URL, a `src/games/<slug>/game.json` + cover, and the shared
`public/hub.js` (back button + visit counting + stars). Visits, ratings and comments use
Pages Functions + a D1 database (`functions/api/`, `server/`, `schema.sql`). Games by other
people are links in `src/lobby/found.json`.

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
status: As of 2026-07-11 (commit bb414e5, deploys to Cloudflare). Shared-keyboard 2-player co-op (P1 WASD / P2 arrows, midpoint camera). Articulated customizable PlayerModel: hats/outfits/faces/HAIR (8 styles + hair-color)/colors + walk cycle. Accurate Caine (denture head). Full cast NPCs (CastNPCs.tsx: Ragatha/Jax/Gangle/Zooble/Kinger + spiky-toothed glassy Bubble) — ALL talkable via proximity+E (nearest-target watcher in HubScene), each with flavor lines; Caine offers a RANDOM adventure. 5 config-driven adventures (src/adventures.ts, AdventureScene.tsx) with 3 distinct hazard mechanics: spinner/orbiters/roamers — Gumball/Starlight/Fungus/Cog(dual-spinner)/BubbleTrouble; collect-all-vs-timer, stun+knockback, win/lose -> hub. Procedural Web Audio (waltz + SFX). Dev-only window.gameStore handle (main.tsx) for phase-jump + rollAdventure smoke tests. Deferred: multiplayer/networking, room customization, day/night+dinner, amusement park, more adventures. NOTE: preview pane freezes rAF so movement/collision/talking/win-lose untestable by Claude (mount+build only) — ALWAYS run the clean-room Cloudflare repro before pushing, see [[livgame-verification-constraints]].
updated: 2026-07-11
links: [ai-platforms-claude, vtube-claude, ai-cad-claude, project-aibo-claude]
-->
