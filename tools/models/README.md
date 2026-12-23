# Models for Longshot

`public/models/*.glb` are built by these scripts with Blender's Python module (`pip install bpy`), then packed:

```
python people.py  <"Ultimate Modular Men" .glb folder> people_raw.glb
python harbour.py harbour_raw.glb <"Ultimate Buildings Pack" .glb folder>
npx @gltf-transform/cli weld people_raw.glb w.glb && npx @gltf-transform/cli quantize w.glb people.glb      # same for harbour
```

- **People and town houses**: [Quaternius](https://quaternius.com), CC0 (public domain). Taken from the copy in
  `trebeljahr/quaternius-showcase`. The beanie and coat tails are ours.
- **Everything else** (rifle, crane, containers, boat, vehicles, sheds, small props) is modelled by `harbour.py`.

A level opts in with `models: true`, and a person with `model: true` in their look. Longshot opened with `?all` unlocks every job, for testing.
