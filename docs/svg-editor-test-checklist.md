# Create design — manual test checklist

Run on `feature/svg-editor` with `npm run dev`, at 1280px desktop and a 360px
mobile viewport. Latest Chrome, Safari, Firefox and Edge. Every check assumes
you opened the tee studio at `/products/heavyweight-boxy-tee` unless stated.

| # | Edge case | Steps | Expected |
| - | --------- | ----- | -------- |
| 1 | Security | Import an SVG containing `<script>`, `onload`, `foreignObject`, `<a xlink:href="javascript:…">` and `href="https://…"`; apply it and download it again. | No script executes; downloaded SVG has none of those nodes/attributes. Sanitisation runs on import, on export and again in the studio. |
| 1b | MIME / size | Try a `.exe`, a 3 MB PNG and a correctly named file with a wrong MIME type. | Friendly toast "Import failed: PNG/JPG/SVG under 2 MB only." No canvas node added. |
| 2 | Images | Import a 6000×4000 PNG, a corrupt PNG and an SVG with a relative path to an external image. | Large image is downscaled to ≤2048px and embedded as a data URI; corrupt file shows a friendly toast; external reference is stripped. |
| 3 | Empty canvas | Click **Apply to product** with no objects. | Button is disabled and the footer says "Add a shape, path or text before applying — an empty canvas cannot be printed." No blank decal is created. |
| 4 | Fonts | Add text in Poppins, Anton and Courier Prime with Regular/Bold, apply, then open the cart and order receipt. | Text is a `<path>` in the exported SVG; all three screens render identically. If a font asset is unavailable, a warning appears once and a system fallback is used. |
| 5 | Large designs | Add 60 objects and paths with hundreds of anchors; edit rapidly on a phone. | A friendly cap message appears instead of adding more. Live preview is debounced 400ms; rotation stays smooth. |
| 6 | Printable area | Drag a shape into the bleed area, then import a tiny image. | Dashed lime safe-zone guide is visible; inline warnings warn about clipping and soft print. Export clips to the safe zone. |
| 7 | Texture quality | Apply a design to bottle, mug and cap; orbit to the back and sides. | Design is sharp at 2048px, transparent where empty, not stretched or mirrored differently from an uploaded SVG, with no seams or WebGL context loss after 10 open/close cycles. |
| 8 | Switch product / colour | Open the editor, draw, change colour in the sidebar, reopen editor; open the editor from the mug studio with a tee draft. | Draft is kept and re-fitted to the new printable area; no work is lost. |
| 9 | Unsaved changes | Edit, then press Esc, click Close, press browser Back, and refresh. | Each asks for confirmation (refresh uses the browser prompt). Draft reopens with the same objects after a reload. |
| 9b | Storage quota | Fill localStorage to quota, then edit. | Inline "Browser storage is full" message; the open design is unaffected and SVG/PNG download still works. |
| 10 | Logged out / expiry | Click **Create design** while logged out; sign in. Sign out in another tab while the editor is open, then press Apply. | Login popup appears and the editor opens after sign-in. On expiry the draft stays; sign-in resumes the pending Apply. |
| 11 | Undo/redo | Apply, then undo/redo 50+ times, then click **New**. | Undo/redo work ≥50 steps and history survives Apply. Only **New** clears history. |
| 12 | Touch | On a 360px phone, pinch to zoom, two-finger pan, drag a shape and drag an anchor handle. | Both gestures work, handles are ≥12px, toolbar scrolls horizontally, panels stack below the canvas. |
| 13 | Accessibility | Tab through the toolbar and panels; press Esc; inspect ARIA. | Every icon button has a label; focus stays in the modal (Radix trap); Esc asks before closing; ARIA live regions announce selection and warnings. |
| 14 | Multiple decals / sides | Save two designs for the tee, apply one to **Chest** and one to **Back** using the existing zone selector. | Both saved designs appear under the Designs tab and reopen editable; the active decal follows the chosen zone, as with uploaded artwork. |
| 15 | Cleanup | Open/close the editor 10 times, then rotate the 3D model. | No console errors, no memory growth, no WebGL context loss; Konva stage and listeners are disposed. |
| 16 | Browser support | Run the happy path in Chrome, Safari, Firefox and Edge. | Editor opens and exports in all four. If canvas APIs are missing, a friendly "needs a current browser" message appears and Upload SVG still works. |
| 17 | Regression | Upload a PNG, add to cart, check out with 4242 4242 4242 4242, open the order receipt and a saved design. | Existing upload, cart merge, checkout, receipt thumbnail and design library behave exactly as before. Covered by `tests/unit/svg-editor-pipeline.test.ts` and `tests/e2e/svg-editor.spec.ts`. |
