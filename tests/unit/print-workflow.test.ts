import { afterEach, expect, it, vi } from "vitest";
import { alignNodes, applyTransform, boundsOf, createDocument, distributeNodes, documentBounds,
  groupNodes, nodeDefaults, nudge, ungroupNode } from "@/lib/svg-editor/model";
import { documentToSvg, rasterizeSvg } from "@/lib/svg-editor/export";
import { importImage } from "@/lib/svg-editor/files";
import { loadFont } from "@/lib/svg-editor/fonts";
import { loadArtwork, prepareArtwork, uploadArtwork } from "@/lib/products/artwork";
import { listDesigns, removeDesign, saveDesign } from "@/lib/svg-editor/storage";

vi.mock("@/lib/svg-editor/fonts", () => ({ loadFont: vi.fn().mockResolvedValue(null) }));
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

const origin = { x: 10, y: 20 };
const doc = createDocument("tee", "front", 900, 900);
const rects = [10, 170, 520].map((x) => nodeDefaults("rect", { x, y: x + 10 }));
const ids = rects.map((node) => node.id);
const drawing = { ...doc, nodes: rects };

it("keeps outer bounds fixed during equal-spacing, align and group operations", () => {
  for (const axis of ["x", "y"] as const) {
    const next = distributeNodes(drawing, ids, axis);
    expect(next.nodes[1]?.[axis]).toBe(axis === "x" ? 265 : 275);
    expect(documentBounds(next)).toEqual(documentBounds(drawing));
  }
  for (const mode of ["left", "right", "middle", "center", "top", "bottom"] as const) {
    const result = alignNodes(drawing, ids, mode);
    const axis = ["left", "right", "center"].includes(mode) ? "x" : "y";
    expect(new Set(result.nodes.map((n) => n[axis])).size).toBe(1);
  }
  const grouped = groupNodes(drawing, ids);
  const group = grouped.nodes[0]!;
  expect(boundsOf(group)).toEqual(documentBounds(drawing));
  expect(ungroupNode(grouped, group.id).nodes).toEqual(rects);
  expect(nudge(grouped, ids, 5, 4).nodes).not.toEqual(grouped.nodes);
  const locked = { ...group, locked: true };
  expect(nudge({ ...doc, nodes: [locked] }, [locked.id], 1, 2).nodes[0]).toEqual(locked);
});

it("exports every shape and preserves hidden group visibility and typographic alignment", async () => {
  const shapes = (["rect", "ellipse", "polygon", "line", "path", "freehand", "text", "image"] as const)
    .map((type) => nodeDefaults(type, origin)).map((shape) => {
      if (shape.type === "text") return { ...shape, text: "A & B\nC", align: "center" as const };
      if ("points" in shape) return { ...shape, points: [0, 0, 4, 5, 7, 9] };
      return shape;
    });
  const transform = { ...origin, scaleX: 2, scaleY: 3, rotation: 45 };
  const nodes = shapes.map((shape) => applyTransform(shape, transform));
  const group = groupNodes(drawing, ids).nodes[0]!;
  const { svg, fontsMissing } = await documentToSvg({ ...doc, nodes: [...nodes, group] }, { texture: true });
  expect(fontsMissing).toBe(true);
  for (const markup of ["<rect", "<ellipse", "<polygon", "<polyline", "<path", "<image", "A &amp; B", 'text-anchor="middle"']) {
    expect(svg).toContain(markup);
  }
  expect((await documentToSvg({ ...doc, nodes: [{ ...group, visible: false }] })).svg).not.toContain("rotate(");
  const getPath = vi.fn().mockReturnValue({ toPathData: () => "M0 0" });
  vi.mocked(loadFont).mockResolvedValue({ getAdvanceWidth: () => 40, getPath } as unknown as NonNullable<Awaited<ReturnType<typeof loadFont>>>);
  expect((await documentToSvg({ ...doc, nodes: shapes })).fontsMissing).toBe(false);
  expect(getPath).toHaveBeenCalledTimes(2);
});

it("round trips editable documents independently of private texture uploads", () => {
  expect(saveDesign({ id: doc.id, slug: doc.slug, zone: doc.zone, name: doc.name, document: drawing, updatedAt: doc.updatedAt })).toBeNull();
  expect(listDesigns(doc.slug)[0]?.document.nodes).toHaveLength(3);
  expect(removeDesign(doc.slug, doc.id)).toBeNull();
  expect(listDesigns(doc.slug)).toEqual([]);
});

it("caps images and resolves signed download bytes without storing signed URLs", async () => {
  const file = new File(["sample"], "logo.png", { type: "image/png" });
  const blob = new Blob(["image"], { type: "image/png" });
  const drawImage = vi.fn();
  vi.stubGlobal("Image", class {
    naturalWidth = 4096;
    naturalHeight = 2048;
    onload?: () => void;
    set src(_value: string) { this.onload?.(); }
    async decode() {}
  });
  vi.stubGlobal("URL", class extends URL {
    static override createObjectURL = vi.fn(() => "blob:sample");
    static override revokeObjectURL = vi.fn();
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect: vi.fn(), drawImage,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb) => cb(blob));
  expect(await importImage(file)).toMatchObject({ width: 2048, height: 1024 });
  expect(await rasterizeSvg("<svg/>", 256)).toContain("data:image/png");
  expect(await prepareArtwork(file)).toEqual(blob);
  await expect(prepareArtwork(new File(["bad"], "x.txt"))).rejects.toThrow();
  const id = crypto.randomUUID();
  const network = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ id }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ url: "https://example.test/art" }) })
    .mockResolvedValueOnce({ ok: true, blob: async () => blob }).mockResolvedValue({ ok: false });
  vi.stubGlobal("fetch", network);
  expect(await uploadArtwork(file, "owner")).toBe(id);
  expect(await loadArtwork(id, new AbortController().signal)).toBe(blob);
  expect(network).toHaveBeenCalledWith("https://example.test/art", expect.objectContaining({ credentials: "omit", cache: "no-store" }));
  await expect(loadArtwork(id, new AbortController().signal)).rejects.toThrow();
  await expect(uploadArtwork(file, "owner")).rejects.toThrow();
});
