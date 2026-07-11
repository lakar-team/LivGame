# Building from a Google Drive folder

## The problem

This project lives in a Google Drive synced folder (`G:\My Drive\...`).
Google Drive's virtual filesystem cannot handle npm's write patterns —
`npm install` creates tens of thousands of small files concurrently, and
Drive silently truncates a large fraction of them to **zero bytes**. The
install *reports success*, but `node_modules` is corrupt: builds fail with
bizarre parse errors, or tools simply behave as if files were empty.
Junctions/symlinks into `node_modules` are not a fix either — the Drive
filesystem rejects creating them ("Incorrect function").

This is not specific to this project: assume **any** npm project in a Google
Drive folder has this problem. Same issue observed in the vtube and AI CAD
projects on this Drive.

## The workaround

Keep the **source of truth on Drive** (so it stays synced/backed up), but do
all node/npm work in a **mirror on the local disk**, then copy the build
output back:

```
G:\My Drive\...\Liv Game        %LOCALAPPDATA%\LivGame-build
  src/, public/, package.json --->  (robocopy /MIR)
                                     npm install        (local disk: safe)
                                     npm run build
  dist/  <---------------------      dist/
```

(The mirror directory name strips spaces from the project folder name — Vite's
dev-server module resolution on Windows breaks on a space in its root path.)

`node_modules` only ever exists in the mirror. The Drive folder never needs
one (and `.gitignore` already excludes `node_modules/` and `dist/` from git).

## Day-to-day usage

Everything is wrapped in [build.ps1](./build.ps1):

```powershell
.\build.ps1            # sync -> install if needed -> build -> dist/ copied back
.\build.ps1 -Install   # force a fresh npm install in the mirror
.\build.ps1 -Dev       # sync, then run the Vite dev server from the mirror
```

Typical build-and-deploy loop:

1. Edit code in the Drive folder as usual.
2. Run `.\build.ps1`.
3. Commit and push — Cloudflare Pages auto-builds and deploys from the
   GitHub remote, so a manual `dist/` upload usually isn't needed (see
   README.md for the Cloudflare project settings).

Notes:

- **Dev server caveat:** `-Dev` serves the *mirror's* files. Edits made on
  Drive are not picked up until you re-run the script (it syncs before
  starting).
- If PowerShell refuses to run the script, unblock it once:
  `powershell -ExecutionPolicy Bypass -File .\build.ps1`
- Adding/upgrading a dependency: edit `package.json` on Drive, then
  `.\build.ps1 -Install`. Never run `npm install` in the Drive folder.
