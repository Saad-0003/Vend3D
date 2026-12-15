import { beforeEach, describe, expect, it } from "vitest";

import { clearCartSync, enqueueCartSync, hasPendingCartSync } from "@/lib/offline/cart-queue";

describe("offline cart queue", () => {
  beforeEach(() => clearCartSync());

  it("records a pending flush and clears it after sync", () => {
    expect(hasPendingCartSync()).toBe(false);
    enqueueCartSync();
    expect(hasPendingCartSync()).toBe(true);
    clearCartSync();
    expect(hasPendingCartSync()).toBe(false);
  });
});
