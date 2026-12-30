import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";

import {
  pushDeleteDesign,
  pushDuplicateDesign,
  pushRenameDesign,
  pushSaveDesign,
} from "@/lib/backend-sync";
import { useDesignsStore } from "@/stores/designs-store";
import type { SavedDesign } from "@/stores/designs-store";

vi.mock("@/lib/backend-sync", () => ({
  pullDesigns: vi.fn().mockResolvedValue(null),
  pushSaveDesign: vi.fn().mockResolvedValue(null),
  pushRenameDesign: vi.fn().mockResolvedValue(null),
  pushDuplicateDesign: vi.fn().mockResolvedValue(null),
  pushDeleteDesign: vi.fn().mockResolvedValue(undefined),
}));

const input = {
  name: "My design",
  slug: "heavyweight-boxy-tee",
  productName: "Heavyweight Boxy Tee",
  configuration: { version: 1 } as SavedDesign["configuration"],
  thumbnail: "",
};

function seed(): SavedDesign {
  return {
    ...input,
    id: "d-seed",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("designs store actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDesignsStore.setState({ designs: [] });
  });

  it("saves a design and mirrors it to the server", async () => {
    let saved: SavedDesign | null = null;
    await act(async () => {
      saved = useDesignsStore.getState().saveDesign(input);
    });
    expect(saved).toMatchObject(input);
    expect(useDesignsStore.getState().designs).toHaveLength(1);
    expect(pushSaveDesign).toHaveBeenCalledWith({ ...input, requestId: saved!.id.slice(2) });
  });

  it("keeps an offline save visible until a successful retry", async () => {
    const store = useDesignsStore.getState();
    const draft = store.saveDesign(input);
    await Promise.resolve();
    expect(useDesignsStore.getState().designs[0]?.syncFailed).toBe(true);
    vi.mocked(pushSaveDesign).mockResolvedValueOnce({ ...seed(), id: "server" });
    await store.retrySave(draft.id);
    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(["server"]);
  });

  it("rejects a blank rename but applies a valid one", async () => {
    useDesignsStore.setState({ designs: [seed()] });
    useDesignsStore.getState().renameDesign("d-seed", "   ");
    expect(useDesignsStore.getState().designs[0]!.name).toBe("My design");

    vi.mocked(pushRenameDesign).mockResolvedValueOnce({ ...seed(), name: "New name" });
    await act(async () => {
      await useDesignsStore.getState().renameDesign("d-seed", "  New name  ");
    });
    expect(useDesignsStore.getState().designs[0]!.name).toBe("New name");
    expect(pushRenameDesign).toHaveBeenCalledWith("d-seed", "New name");
  });

  it("duplicates with a fresh id and clears ordered state", async () => {
    useDesignsStore.setState({ designs: [{ ...seed(), orderedAt: "2026-02-01T00:00:00.000Z" }] });
    let copy: SavedDesign | null = null;
    await act(async () => {
      copy = useDesignsStore.getState().duplicateDesign("d-seed");
    });
    expect(copy).not.toBeNull();
    expect(copy!.id).not.toBe("d-seed");
    expect(copy!.name).toBe("My design copy");
    expect(copy!.orderedAt).toBeUndefined();
    expect(pushDuplicateDesign).toHaveBeenCalledWith("d-seed");
  });

  it("removes a design and marks another as ordered", async () => {
    useDesignsStore.setState({ designs: [seed(), { ...seed(), id: "d-two", name: "Second" }] });
    vi.mocked(pushDeleteDesign).mockResolvedValueOnce(true);
    const removed = await useDesignsStore.getState().removeDesign("d-seed");
    await act(async () => {});
    expect(removed?.id).toBe("d-seed");
    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(["d-two"]);
    expect(pushDeleteDesign).toHaveBeenCalledWith("d-seed");

    useDesignsStore.getState().markOrdered("d-two");
    expect(useDesignsStore.getState().designs[0]!.orderedAt).toEqual(expect.any(String));
  });

  it("restores a design without duplicating it", () => {
    const design = seed();
    useDesignsStore.setState({ designs: [{ ...design, id: "other" }] });
    useDesignsStore.getState().restoreDesign(design);
    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(["d-seed", "other"]);
  });
});

it("keeps a confirmed design on failed rename or delete", async () => {
  useDesignsStore.setState({ designs: [seed()] });
  expect(await useDesignsStore.getState().renameDesign("d-seed", "Changed")).toBe(false);
  expect(await useDesignsStore.getState().removeDesign("d-seed")).toBeNull();
  expect(useDesignsStore.getState().designs).toEqual([seed()]);
});
