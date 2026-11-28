import { describe, expect, it } from "vitest";

import {
  addNode,
  alignNodes,
  applyTransform,
  cloneNode,
  countObjects,
  countPoints,
  createDocument,
  distributeNodes,
  duplicateNodes,
  findNode,
  flatten,
  groupNodes,
  newId,
  nodeDefaults,
  nudge,
  parseDocument,
  refitDocument,
  removeNodes,
  reorderNode,
  ungroupNode,
  updateNode,
} from "@/lib/svg-editor/model";
import { EDITOR_LIMITS } from "@/lib/svg-editor/types";

const doc = () => createDocument("heavyweight-boxy-tee", "chest", 1024, 1024, "Test");

describe("svg editor document model", () => {
  it("creates an empty v1 document and round-trips through zod", () => {
    const created = doc();
    expect(created.nodes).toEqual([]);
    expect(parseDocument(JSON.parse(JSON.stringify(created)))).toEqual(created);
    expect(parseDocument({ ...created, version: 99 })).toBeNull();
    expect(parseDocument({ ...created, nodes: [{ type: "script" }] })).toBeNull();
  });

  it("adds, updates, finds and removes nodes including group children", () => {
    let state = doc();
    const rect = nodeDefaults("rect", { x: 10, y: 20 });
    state = addNode(state, rect);
    state = updateNode(state, rect.id, { fill: "#ffffff" });
    expect(findNode(state, rect.id)).toMatchObject({ fill: "#ffffff" });
    expect(countObjects(state)).toBe(1);
    state = addNode(state, nodeDefaults("ellipse", { x: 200, y: 200 }));
    state = groupNodes(state, state.nodes.map((node) => node.id));
    expect(state.nodes[0]?.type).toBe("group");
    const child = state.nodes[0]?.type === "group" ? state.nodes[0].children[0] : undefined;
    if (!child) throw new Error("group child missing");
    state = updateNode(state, child.id, { name: "Renamed" });
    expect(findNode(state, child.id)?.name).toBe("Renamed");
    state = ungroupNode(state, state.nodes[0]?.id ?? "");
    expect(state.nodes).toHaveLength(2);
    state = removeNodes(state, [rect.id]);
    expect(findNode(state, rect.id)).toBeUndefined();
  });

  it("caps object count and path points with friendly errors", () => {
    let state = doc();
    expect(() => {
      for (let i = 0; i < EDITOR_LIMITS.objects + 1; i += 1) {
        state = addNode(state, nodeDefaults("rect", { x: i, y: i }));
      }
    }).toThrow(/already has 60 objects/);

    const longPath = { ...nodeDefaults("path", { x: 0, y: 0 }), points: Array.from({ length: 4001 }, (_, i) => i) };
    expect(() => addNode(doc(), longPath)).toThrow(/too many path points/);
    expect(countPoints(addNode(doc(), nodeDefaults("polygon", { x: 0, y: 0 })))).toBe(3);
  });

  it("reorders, nudges, duplicates, aligns and distributes deterministically", () => {
    let state = doc();
    const a = nodeDefaults("rect", { x: 0, y: 0 });
    const b = nodeDefaults("rect", { x: 100, y: 50 });
    const c = nodeDefaults("rect", { x: 200, y: 150 });
    state = [a, b, c].reduce((current, node) => addNode(current, node), state);
    expect(reorderNode(state, a.id, 1).nodes[1]?.id).toBe(a.id);
    state = nudge(state, [a.id], 8, -4);
    expect(findNode(state, a.id)).toMatchObject({ x: 8, y: -4 });
    state = alignNodes(state, [a.id, b.id, c.id], "top");
    expect(findNode(state, b.id)?.y).toBe(-4);
    state = distributeNodes(state, [a.id, b.id, c.id], "x");
    const xs = [a, b, c].map((node) => findNode(state, node.id)?.x ?? 0);
    expect(xs[1]).toBeGreaterThan(xs[0] ?? 0);
    expect(xs[2]).toBeGreaterThan(xs[1] ?? 0);
    const cloned = cloneNode(a);
    expect(cloned.id).not.toBe(a.id);
    expect(duplicateNodes(state, [a.id]).nodes).toHaveLength(4);
  });

  it("folds Konva scale into dimensions and re-fits on product change", () => {
    const rect = nodeDefaults("rect", { x: 10, y: 20 });
    const transformed = applyTransform(rect, { x: 30, y: 40, scaleX: 2, scaleY: 3, rotation: 15 });
    expect(transformed).toMatchObject({ x: 30, y: 40, width: 240, height: 240, rotation: 15 });

    let state = addNode(doc(), rect);
    state = addNode(state, nodeDefaults("path", { x: 0, y: 0 }));
    state = refitDocument(state, 512, 512, "back");
    expect(state).toMatchObject({ width: 512, height: 512, zone: "back" });
    expect(state.nodes[0]).toMatchObject({ x: 5, y: 10 });
    expect(flatten(state.nodes)).toHaveLength(2);
  });

  it("generates unique ids", () => {
    expect(newId()).not.toBe(newId());
  });
});
