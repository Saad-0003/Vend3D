# 3D model credits

The four product models bundled in `src/assets/models/` are freely licensed and
are the only models used by the hero and the studio. They came from
[Poly Pizza](https://poly.pizza); attribution applies to the source models,
while the files in this repository are processed derivatives (meshes split,
renamed and repainted so the studio can address each part by name).

| File | Product | Source model | Author | Source | Licence |
| --- | --- | --- | --- | --- | --- |
| `shirt.glb` | Heavyweight Boxy Tee | T-shirt | Poly by Google | <https://poly.pizza/m/bdOMzzh-fSl> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `mug.glb` | Luna Glazed Mug | Mug | MilkAndBanana | <https://poly.pizza/m/54cOZNS04L> | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `cap.glb` | Structured 6-Panel Cap | Baseball cap | Poly by Google | <https://poly.pizza/m/aaC5GgcWEhM> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `bottle.glb` | Insulated Steel Bottle | Thermos | Poly by Google | <https://poly.pizza/m/dm0ZTuKAs45> | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

The derivatives are normalized (longest axis ≈ 1 unit, base at `y = 0`, centred
on XZ) and their named meshes are preserved: `body`, `lid`, `crown`, `brim`,
`handle`. Sizes before any further optimization: shirt 177 KB, bottle 35 KB,
cap 10 KB, mug 7 KB — all well under the 1.5 MB budget, so no lossy
recompression is applied to the assets the approved UI renders.

`npm run optimize:models` writes validated, name-preserving copies to
`public/models/optimized/` and reports when a source is already smaller than a
recompressed version. The original attribution lives in
`public/models/CREDITS.md`; this file is the canonical source/licence record.

## SVG editor fonts

The in-browser design editor outlines text on export using static TTF files in
`public/fonts/editor/`, all from the Google Fonts repository under the SIL Open
Font License. The full licence text for each family is stored beside the font.

| Family | Files | Source | Licence |
| --- | --- | --- | --- |
| Poppins | `Poppins-Regular.ttf`, `Poppins-Bold.ttf` | <https://github.com/google/fonts/tree/main/ofl/poppins> | OFL 1.1 |
| Anton | `Anton-Regular.ttf` | <https://github.com/google/fonts/tree/main/ofl/anton> | OFL 1.1 |
| Courier Prime | `CourierPrime-Regular.ttf`, `CourierPrime-Bold.ttf` | <https://github.com/google/fonts/tree/main/ofl/courierprime> | OFL 1.1 |
