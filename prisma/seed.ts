/**
 * Idempotent seed (plan.md Phase 2): upsert by slug, so running
 * `npm run db:seed` twice produces no duplicates. Model GLBs are copied from
 * the bundled sources into `public/models` (idempotent) so the DB's `modelUrl`
 * resolves for server-side consumers; the studio itself keeps loading the
 * bundled assets (D-072).
 */

import { PrismaClient, Prisma } from "@prisma/client";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

import { productUpserts } from "./seed-data";

const repoRoot = path.resolve(__dirname, "..");

/** Slugs whose GLB must exist before the seed runs (plan.md: never fabricate). */
const REQUIRED_MODELS: Record<string, string> = {
  "heavyweight-boxy-tee": "shirt.glb",
  "luna-glazed-mug": "mug.glb",
  "structured-6-panel-cap": "cap.glb",
  "insulated-steel-bottle": "bottle.glb",
};

function copyModels(): void {
  const destDir = path.join(repoRoot, "public", "models");
  mkdirSync(destDir, { recursive: true });
  for (const [slug, file] of Object.entries(REQUIRED_MODELS)) {
    const source = path.join(repoRoot, "src", "assets", "models", file);
    if (!existsSync(source)) {
      throw new Error(
        `Missing GLB for seeded product "${slug}": src/assets/models/${file}. ` +
          "Ask the human for the model file — never substitute or fabricate one.",
      );
    }
    const dest = path.join(destDir, file);
    if (!existsSync(dest)) copyFileSync(source, dest);
  }
}

async function main(): Promise<void> {
  copyModels();

  const prisma = new PrismaClient();
  try {
    for (const { slug, data } of productUpserts()) {
      await prisma.product.upsert({
        where: { slug },
        update: data,
        // The update and create inputs accept the same literal shape here;
        // Prisma's generated create type only differs by the defaulted fields.
        create: data as Prisma.ProductUncheckedCreateInput,
      });
    }
    const count = await prisma.product.count();
    console.log(`Seed complete: ${count} products (upsert by slug, idempotent).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
