import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CartSync } from "@/components/cart/cart-sync";
import { useCartStore } from "@/stores/cart-store";
import { settleCart } from "@/stores/cart-store";
import { pushCart } from "@/lib/backend-sync";

vi.mock("@/lib/backend-sync", () => ({ pushCart: vi.fn() }));
it("keeps checkout blocked until a failed cart write succeeds", async () => {
  vi.mocked(pushCart).mockResolvedValueOnce(null).mockResolvedValueOnce([]);
  await useCartStore.getState().syncToServer();
  expect(await settleCart()).toBe(false);
  render(<CartSync />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Retry sync" }));
  expect(await settleCart()).toBe(true);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});
