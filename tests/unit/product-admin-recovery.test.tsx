import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProductsScreen } from "@/components/admin/products/products-screen";
import { pullAdminProducts } from "@/lib/backend-sync";

vi.mock("@/lib/backend-sync", () => ({ pullAdminProducts: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("shows a retry instead of stale admin products when the catalog is unreachable", async () => {
  vi.mocked(pullAdminProducts).mockResolvedValueOnce(null).mockResolvedValueOnce([]);
  render(<ProductsScreen />);
  expect(await screen.findByText(/Check your connection and admin session/)).toBeVisible();
  expect(screen.queryByRole("table")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/There are no products in the catalog/)).toBeVisible();
});
