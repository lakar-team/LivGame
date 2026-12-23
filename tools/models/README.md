# Models for Longshot

`public/models/*.glb` are built by these scripts with Blender's Python module (`pip install bpy`), then packed:

```
python people.py quaternius_folder people_raw.glb            # folder holding modular_men/ and modular_women/
python props.py  out_folder quaternius_folder [pack ...]  # writes <pack>_raw.glb; packs: common harbour town home abbey rail ruins
npx @gltf-transform/cli weld X_raw.glb w.glb && npx @gltf-transform/cli quantize w.glb X.glb      # for each file
```

- **People, furniture, trees, rocks, town houses, street lamps**: [Quaternius](https://quaternius.com), CC0 (public domain).
  Taken from `public/glb` in `trebeljahr/quaternius-showcase`.
- **Everything else** (rifles and other held things, hats, scarves, robes, harbour, monastery, train and viaduct, ruins,
  tram, cars, bar, mountains) is modelled by the scripts. `kit.py` holds the shared modelling helpers.

Every level loads `people` and `common`, plus the packs it lists in `models`. Models are only for show: what a bullet can
hit is set by the boxes in `src/longshot/levels.ts` (`World.ghost` leaves the boxes and draws nothing), so if you move or
resize something in a model, move its boxes too. Longshot opened with `?all` unlocks every job, for testing.
