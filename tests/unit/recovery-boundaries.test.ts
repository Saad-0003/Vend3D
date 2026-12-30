import { describe, expect, it, vi } from "vitest";
import { readAdminRecords, readLiveCatalog, readServerCatalog } from "@/lib/catalog-live";
import { getProductConfig, productConfigs } from "@/lib/products/config";
import { applyColorParam, defaultConfiguration, hexToHue, parseConfiguration, reconcile } from "@/lib/products/configuration";
import { addNode, alignNodes, applyTransform, cloneNode, createDocument, distributeNodes, documentBounds,
  groupNodes, limitError, nodeDefaults, pasteNodes, refitDocument, ungroupNode } from "@/lib/svg-editor/model";
import { printWarnings, documentToSvg } from "@/lib/svg-editor/export";
import { importImage } from "@/lib/svg-editor/files";
import { loadFont } from "@/lib/svg-editor/fonts";
import { listDesigns, saveDesign, saveDraft, clearDraft, loadLatestDraft } from "@/lib/svg-editor/storage";

vi.mock("@/lib/svg-editor/fonts", () => ({ loadFont: vi.fn().mockResolvedValue(null) }));

describe("recovery and fallback settings", () => {
  const storage = (records: unknown) => ({ getItem: () => JSON.stringify({ state: { records } }) });
  const base = {
    id: "test-bottle", category: "Bottle", name: "Test vessel", description: "Reusable vessel",
    status: "active", priceCents: 4200, updatedAt: "2026-01-01",
    parts: [null, {}, { id: "body" }, { id: "body", label: "Shell" }],
    decalZones: [null, {}, { id: "one" }, { id: "one", label: "Side" }],
  };
  it("drops malformed entries and retains a usable catalog under damaged storage", () => {
    for (const source of [null, storage(null), storage(["bad", base.id, {}, { ...base, parts: null }]), { getItem: () => "{" }]) {
      expect(readAdminRecords(source)).toEqual([]);
    }
    const [entry] = readAdminRecords(storage([base]));
    expect(entry?.category).toBe("Drinkware");
    expect(entry?.parts).toEqual([{ id: "body", label: "Shell", color: "#c6f135" }]);
    expect(entry?.decalZones[0]?.partId).toBe("body");
    const saved = readLiveCatalog(storage([{ ...base, decalZones: null, model: { dataUrl: "sample-model" }, cardImage: { dataUrl: "sample-card" } }]));
    expect(saved.configs[base.id]?.model.glb).toBe("sample-model");
    expect(saved.products.find((item) => item.id === base.id)?.image).toBe("sample-card");
    expect(readAdminRecords(storage([{ ...base, fallbackImage: "fallback" }]))[0]?.image).toBe("fallback");
  });

  it("keeps defaults usable for a catalog row with sparse settings", () => {
    const product = { ...base, category: "Headwear" as const, slug: base.id, zones: {},
      image: "/cap.png", modelUrl: "", releasedAt: base.updatedAt };
    expect(readServerCatalog([product]).configs[base.id]?.decal.enabled).toBe(false);
    const item = readServerCatalog([{ ...product, zones: { decalZones: ["front"], engraveZones: ["front"] } }]);
    expect(item.configs[base.id]?.decal.zones[0]).toMatchObject({ partId: "body", method: "embroidery" });
    expect(item.configs[base.id]?.engrave.enabled).toBe(true);
  });

  it("reconciles unavailable colors, engraving fonts, finishes, extras and decal zones", () => {
    for (const item of productConfigs) {
      const baseline = defaultConfiguration(item);
      const invalid = { ...baseline, parts: {}, extras: {}, engrave: { ...baseline.engrave, color: "invalid", font: "missing" },
        decal: { name: "sample", zone: "retired", scale: 1, rotation: 0, offsetX: 0, offsetY: 0, avoidSeams: true } };
      const next = reconcile(item, invalid);
      expect(next.decal?.zone).toEqual(item.decal.enabled ? item.decal.zones[0]?.id : undefined);
      expect(next.engrave.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(reconcile(item, next)).toEqual(next);
      expect(applyColorParam(item, baseline, "missing")).toBe(baseline);
      expect(parseConfiguration(item, { ...baseline, slug: "other" })).toEqual(baseline);
    }
    const tee = getProductConfig("heavyweight-boxy-tee")!;
    const blank = { ...tee, parts: tee.parts.map((part) => ({ ...part, swatches: [], allowCustomColor: false })),
      decal: { ...tee.decal, enabled: true, zones: [] } };
    const defaults = defaultConfiguration(blank);
    expect(applyColorParam(blank, defaults, "onyx")).toBe(defaults);
    expect(defaults.parts.body?.color).toBe("#c6f135");
    expect(["#ff0000", "#00ff00", "#0000ff", "#ff00ff", "#ffffff"].map(hexToHue)).toEqual([0, 120, 240, 300, 0]);
  });
});

describe("print constraints", () => {
  const doc = createDocument("sample", "one", 600, 600);
  const origin = { x: 100, y: 120 };
  const rect = nodeDefaults("rect", origin);
  const line = nodeDefaults("line", origin);
  const path = nodeDefaults("path", origin);
  const text = nodeDefaults("text", origin);
  const image = nodeDefaults("image", origin);
  it("preserves groups and object limits when moving between zones", () => {
    const group = groupNodes({ ...doc, nodes: [rect, line] }, [rect.id, line.id]).nodes[0]!;
    const duplicate = cloneNode(group);
    expect(duplicate.id).not.toBe(group.id);
    const next = refitDocument(addNode({ ...doc, nodes: [text, path] }, group), 300, 1200);
    expect(next.nodes.map((item) => item.x)).toEqual([50, 50, 50]);
    expect(next.zone).toBe("one");
    expect(pasteNodes(doc, [group]).nodes[0]?.id).not.toBe(group.id);
    expect(applyTransform(group, { ...origin, scaleX: 0, scaleY: 0, rotation: 45 }).rotation).toBe(45);
    expect(alignNodes(doc, [], "center")).toBe(doc);
    expect(distributeNodes(doc, [], "x")).toBe(doc);
    expect(groupNodes(doc, [])).toBe(doc);
    expect(groupNodes(doc, ["a", "b"])).toBe(doc);
    expect(ungroupNode(doc, "missing")).toBe(doc);
    expect(pasteNodes(doc, [])).toBe(doc);
    expect(documentBounds(doc)).toBeNull();
    expect(documentBounds({ ...doc, nodes: [{ ...rect, visible: false }] })).toBeNull();
    expect(() => pasteNodes(doc, Array(61).fill(rect))).toThrow(/objects/);
    if (path.type !== "path") throw new Error("Wrong shape");
    const closed = { ...path, points: Array(4000).fill(1), closed: true };
    expect(limitError(doc, [closed])).toMatch(/path points/);
    expect(limitError({ ...doc, nodes: [closed] })).toMatch(/path points/);
  });

  it("reports print boundaries and undersized raster and vector images", () => {
    if (image.type !== "image") throw new Error("Wrong shape");
    expect(printWarnings(doc)).toEqual([]);
    for (const point of [{ x: 1 }, { y: 1 }, { x: 520 }, { y: 530 }]) {
      expect(printWarnings({ ...doc, nodes: [{ ...rect, ...point }] })[0]).toContain("clipped");
    }
    const check = (src: string) => printWarnings({ ...doc, nodes: [{ ...image, src }] });
    for (const source of ["", "invalid", "data:image/png;base64,a", "data:image/png;base64,AA==",
      "data:image/svg+xml;base64," + btoa("<svg/>")]) expect(check(source)).toEqual([]);
    expect(check("data:image/svg+xml;base64," + btoa('<svg width="24" height="24"/>'))[0]).toContain("DPI");
    expect(check("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")[0]).toContain("DPI");
  });

  it("handles SVG dimensions, view boxes and empty paths", async () => {
    for (const [markup, width, height] of [
      ["<svg/>", 256, 256], ['<svg width="45"/>', 45, 45],
      ['<svg viewBox="0 0 10 30"/>', 10, 30], ['<svg width="20" viewBox="0 0 10 30"/>', 20, 60],
    ] as const) {
      const file = new File([markup], "example.svg", { type: "image/svg+xml" });
      Object.defineProperty(file, "text", { value: async () => markup });
      expect(await importImage(file)).toMatchObject({ width, height });
    }
    await expect(importImage(new File([], "sample.txt"))).rejects.toThrow();
    if (path.type !== "path" || text.type !== "text") throw new Error("Wrong shape");
    const fallback = await documentToSvg({ ...doc, nodes: [
      { ...path, points: [] }, { ...path, points: [0, 0, 2, 2, 4, 0], closed: true },
      { ...text, align: "right" }, { ...text, align: "left" },
    ] });
    expect(fallback.svg).toContain(" Z");
    expect(fallback.svg).toContain('text-anchor="end"');
    const getPath = vi.fn().mockReturnValue({ toPathData: () => "M0 0" });
    vi.mocked(loadFont).mockResolvedValue({ getAdvanceWidth: () => 26, getPath } as unknown as NonNullable<Awaited<ReturnType<typeof loadFont>>>);
    await documentToSvg({ ...doc, nodes: [{ ...text, text: " " }, { ...text, align: "right" }, text] });
    expect(getPath).toHaveBeenCalledTimes(2);
  });

  it("preserves the latest draft when an older revision is removed", () => {
    localStorage.clear();
    const later = { ...doc, id: "later" };
    saveDraft(doc.slug, doc);
    saveDraft(doc.slug, later);
    clearDraft(doc.slug, doc.id);
    expect(loadLatestDraft(doc.slug)?.id).toBe("later");
    clearDraft(doc.slug, later.id);
    expect(loadLatestDraft(doc.slug)).toBeNull();
    for (const document of [doc, later]) saveDesign({ ...document, document });
    expect(listDesigns(doc.slug)).toHaveLength(2);
    localStorage.clear();
  });
});
