# Livgame

A customizable-character co-op adventure game. The player falls out of a
black hole into a surreal circus world alongside a companion character,
landing among the Digital Circus cast. Personal, non-commercial fan project.

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [React](https://react.dev/) for UI (menus, character customization, HUD)
- [three.js](https://threejs.org/) via [react-three-fiber](https://docs.pmnd.rs/react-three-fiber) + [drei](https://github.com/pmndrs/drei)

## Getting started

This folder lives on Google Drive — **do not run `npm install` directly
here**, it corrupts `node_modules`. Use the build wrapper instead. See
[BUILD.md](./BUILD.md) for why and how.

```powershell
.\build.ps1 -Dev       # install deps (first run) + start the dev server
.\build.ps1            # production build -> dist/
```

## Deployment

Pushes to `main` on [github.com/lakar-team/LivGame](https://github.com/lakar-team/LivGame)
auto-deploy to Cloudflare Pages
([dashboard](https://dash.cloudflare.com/74e41ff5246dd3dee09a6e81385ef513/pages/view/livgame)).
Build command: `npm run build`. Output directory: `dist`.
