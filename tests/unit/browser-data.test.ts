import { expect, it } from "vitest";
import { clearAccountCopies } from "@/lib/account/browser-data";

it("clears account-local drafts and sync markers without touching guest or other accounts", () => {
  const keys = ["cart:one", "cart-sync-pending:one", "svg-editor:one:drafts", "configurator:one:tee",
    "configurator:guest:tee", "svg-editor:one-more:drafts", "orders:two"];
  localStorage.clear();
  for (const key of keys) localStorage.setItem(`vend3d-${key}`, "sample");
  clearAccountCopies(localStorage, "one");
  expect(Object.keys(localStorage).sort()).toEqual(keys.slice(4).map((key) => `vend3d-${key}`).sort());
  localStorage.clear();
});
