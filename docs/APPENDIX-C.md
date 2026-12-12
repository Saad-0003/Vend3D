# Appendix C — 3D Model Credits & Attribution

## C.1 Rendering engine vs. model files

Vend3D uses **both**, and they are different things:

- **three.js** (via `@react-three/fiber` v9 and `@react-three/drei` v10) is the **WebGL rendering engine**. It draws the scene in the browser on the user's GPU; the server never renders 3D.
- **GLB files** are the **actual product models** that three.js loads and displays. Four GLBs ship with the app in `src/assets/models/` (`shirt.glb`, `mug.glb`, `cap.glb`, `bottle.glb`) and are bundled via webpack `asset/resource`. Optimized copies are written by `npm run optimize:models` to `public/models/optimized/`.

The studio changes each model's materials (colour/finish) and projects decals and engraving text onto named meshes (`body`, `lid`, `crown`, `brim`, `handle`). Models are loaded lazily with `next/dynamic({ ssr: false })`, `dpr={[1, 1.75]}`, a 20 s timeout and three load attempts.

## C.2 Source models and authors

All four source models come from [Poly Pizza](https://poly.pizza). The files in this repository are **processed derivatives** (meshes split/renamed, base colours baked in, geometry normalized to 1 unit with the base at `y = 0`, hidden geometry pruned). Attribution applies to the **source models** as required by CC BY 3.0.

| Product (Vend3D) | File | Source model title | Author | Source | Licence |
| --- | --- | --- | --- | --- | --- |
| Heavyweight Boxy Tee | `shirt.glb` | T-shirt | **Poly by Google** | <https://poly.pizza/m/bdOMzzh-fSl> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Luna Glazed Mug | `mug.glb` | Mug | **MilkAndBanana** | <https://poly.pizza/m/54cOZNS04L> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Structured 6-Panel Cap | `cap.glb` | Baseball cap | **Poly by Google** | <https://poly.pizza/m/aaC5GgcWEhM> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Insulated Steel Bottle | `bottle.glb` | Thermos | **Poly by Google** | <https://poly.pizza/m/dm0ZTuKAs45> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

## C.3 Attribution statement (use this wording in the report)

> The T-shirt ("T-shirt"), baseball cap ("Baseball cap") and thermos ("Thermos") models are by **Poly by Google**, sourced from Poly Pizza, and are licensed under [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/). The mug ("Mug") model is by **MilkAndBanana**, sourced from Poly Pizza, and is released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). All four models were modified for Vend3D: meshes were classified and grouped into named parts for independent colouring, base colours were baked into materials, geometry was normalized (longest axis ≈ 1 unit, base at `y = 0`, centred on XZ), and unused/hidden geometry was pruned. Source URLs are listed in the table above.

This satisfies CC BY 3.0's requirements: author attribution, work title, source link, licence link and an indication that changes were made. CC0 requires no attribution, but the mug author is credited for completeness.

Canonical records in the repository: `docs/CREDITS.md` and `public/models/CREDITS.md`.

## C.4 Other credited assets (optional in this appendix)

- **Editor fonts** (Poppins, Anton, Courier Prime) are from the Google Fonts repository under the SIL Open Font License 1.1, with licence text stored beside each TTF in `public/fonts/editor/`.
- **Brand marks and product photography** were supplied by the project team (see `docs/ui-reference/`).
