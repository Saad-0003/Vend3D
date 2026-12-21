import { beforeEach, describe, expect, it } from "vitest";

import { clearCartSync, enqueueCartSync, hasPendingCartSync, setCartOwner } from "@/lib/offline/cart-queue";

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

it("keeps pending writes separate across sessions", () => {
  setCartOwner("first");
  enqueueCartSync();
  setCartOwner("second");
  expect(hasPendingCartSync()).toBe(false);
  setCartOwner("first");
  expect(hasPendingCartSync()).toBe(true);
  clearCartSync();
  setCartOwner(null);
});
