import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";

import { pullDesigns } from "@/lib/backend-sync";
import { useDesignsStore } from "@/stores/designs-store";
import type { SavedDesign } from "@/stores/designs-store";

vi.mock("@/lib/backend-sync", () => ({
  pullDesigns: vi.fn(),
  pushSaveDesign: vi.fn().mockResolvedValue(null),
  pushRenameDesign: vi.fn().mockResolvedValue(null),
  pushDuplicateDesign: vi.fn().mockResolvedValue(null),
  pushDeleteDesign: vi.fn().mockResolvedValue(undefined),
}));

const serverRow = (id: string): SavedDesign => ({
  id,
  name: `Server ${id}`,
  slug: "heavyweight-boxy-tee",
  productName: "Heavyweight Boxy Tee",
  configuration: {} as SavedDesign["configuration"],
  thumbnail: "",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
});

describe("design library server sync (Phase 7)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDesignsStore.setState({ designs: [] });
  });

  it("replaces server rows but keeps unsynced local drafts", async () => {
    const local: SavedDesign = {
      ...serverRow("d-local"),
      name: "Local draft",
    };
    useDesignsStore.setState({ designs: [local] });
    vi.mocked(pullDesigns).mockResolvedValue([serverRow("uuid-1")]);

    await act(async () => {
      await useDesignsStore.getState().hydrateFromServer();
    });

    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(["uuid-1", "d-local"]);
  });

  it("leaves the local list untouched when the server is unavailable", async () => {
    vi.mocked(pullDesigns).mockResolvedValue(null);
    useDesignsStore.setState({ designs: [serverRow("uuid-2")] });

    await act(async () => {
      await useDesignsStore.getState().hydrateFromServer();
    });

    expect(useDesignsStore.getState().designs.map((d) => d.id)).toEqual(["uuid-2"]);
  });
});
