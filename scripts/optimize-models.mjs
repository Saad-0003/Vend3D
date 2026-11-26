/**
 * Phase 1 model pipeline. Produces validated `public/models/optimized/*.glb`
 * copies from the four licensed sources in `src/assets/models/`.
 *
 * The shipped UI keeps importing the originals (they are 7–177 KB, already
 * normalized, and Draco/meshopt on a 7 KB mesh can make it *larger*). This
 * script is the documented, repeatable optimization path: it applies meshopt
 * geometry compression, a 2048px texture cap, pruning/dedup, preserves the
 * named meshes the studio paints, and refuses any output over 1.5 MB. When a
 * recompressed file is larger, the smaller validated source is copied instead
 * and the reason is printed — never a silent regression.
 */

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "node_modules", "@gltf-transform", "cli", "bin", "cli.js");
const srcDir = path.join(root, "src", "assets", "models");
const outDir = path.join(root, "public", "models", "optimized");
const MAX_BYTES = 1.5 * 1024 * 1024;

/** Mesh names the studio's colour controls depend on (never join/rename them). */
const NAMED_MESHES = {
  "shirt.glb": ["body"],
  "mug.glb": ["body", "handle"],
  "cap.glb": ["crown", "brim"],
  "bottle.glb": ["body", "lid"],
};

function hasNamedMeshes(file, names) {
  const bytes = readFileSync(file);
  if (bytes.toString("ascii", 0, 4) !== "glTF") return false;
  const jsonLength = bytes.readUInt32LE(12);
  const json = bytes.toString("utf8", 20, 20 + jsonLength);
  // gltf-transform pretty-prints its JSON chunk, so tolerate whitespace.
  return names.every((name) => new RegExp(`"name"\\s*:\\s*"${name}"`).test(json));
}

function optimize(source, target) {
  const args = [
    cli,
    "optimize",
    source,
    target,
    "--compress",
    "meshopt",
    "--join",
    "false",
    "--join-meshes",
    "false",
    "--join-named",
    "false",
    "--palette",
    "false",
    "--prune-solid-textures",
    "false",
    "--simplify",
    "false",
    "--texture-size",
    "2048",
    "--texture-compress",
    "false",
  ];
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  return result.status === 0;
}

mkdirSync(outDir, { recursive: true });
let failed = false;

for (const [file, names] of Object.entries(NAMED_MESHES)) {
  const source = path.join(srcDir, file);
  if (!statSync(source, { throwIfNoEntry: false })) {
    console.error(`Missing source model: src/assets/models/${file}`);
    failed = true;
    continue;
  }

  const sourceSize = statSync(source).size;
  // The CLI infers glTF vs GLB from the output extension — keep .glb on the temp.
  const temp = path.join(outDir, `.${file.replace(/\.glb$/, "")}.tmp.glb`);
  const target = path.join(outDir, file);
  const compressed = optimize(source, temp);
  const candidate = compressed && statSync(temp).size < sourceSize ? temp : source;
  const reason = compressed
    ? candidate === source
      ? "source already smaller; kept original"
      : "meshopt + prune"
    : "optimizer failed; kept validated source";

  if (!hasNamedMeshes(candidate, names)) {
    console.error(`${file}: named meshes missing after optimization — not publishing.`);
    failed = true;
    continue;
  }
  const size = statSync(candidate).size;
  if (size > MAX_BYTES) {
    console.error(`${file}: ${size} bytes exceeds the 1.5 MB budget.`);
    failed = true;
    continue;
  }

  copyFileSync(candidate, target);
  console.log(
    `${file}: ${(size / 1024).toFixed(1)} KB (source ${(sourceSize / 1024).toFixed(1)} KB) — ${reason}`,
  );
  if (candidate === temp) unlinkSync(temp);
}

if (failed) process.exitCode = 1;
