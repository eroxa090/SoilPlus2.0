# Hero "Aul": how the assets are made

- `node scripts/hero-aul/bake.mjs` builds the aul (`world.mjs`, metres), path-traces its bounced light into the
  vertices (`light.mjs`, about a minute with `324` rays, the setting used for release) and writes `public/hero-aul/aul.bin`.
- `node scripts/hero-aul/textures.mjs` compresses the scans, the sky and the environment map.
- `still-*.webp` are frames of the scene itself. In development `window.__aul.hold(seconds, scroll)` freezes any
  moment: `open` is `hold(0)`, `aul` is `hold(9.2)`, `ground` is `hold(9.2, 0.85)`; `-tall` ones are taken at 450x960.
  Retake them after changing the scene, or the poster will not match the first live frame.
- `public/images/aul/*.webp`, the picture each inner page opens with, are frames of the same scene from other viewpoints:
  `hold(...args)` with the arguments in `page-shots.json`, canvas only, at 2000x840, then webp at quality 74.

`AUL_SCANS` points at the folder with the original Poly Haven files (CC0, names in `public/hero-aul/CREDITS.txt`),
`AUL_STL` at `hardware/probe_mini/out/`. To swap a surface, replace its two files and look at `TABLE` in
`components/hero/aul/scene/surfaces.ts`: wear, dirt and grading are applied on top of whatever scan is there.

The bed is modelled in two halves that meet exactly on the plane z = `PROBE.p[2]`; the front half drops away and shows
`face`, painted by `components/hero/aul/scene/earth.ts`. The score of the whole hero is in `scene/path.ts`.
