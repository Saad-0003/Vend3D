import { afterEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ProfilePanel, SettingsPanel } from "@/components/account/account-panels";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";

const originalSignOut = useAuthStore.getState().signOut;

afterEach(() => {
  useAuthStore.setState({ signOut: originalSignOut });
});

it("previews profile edits without implying a server save", async () => {
  const user = userEvent.setup();
  render(<ProfilePanel user={{ id: "demo", name: "Ada", email: "ada@example.com", role: "user" }} />);
  const reset = screen.getByRole("button", { name: "Reset preview" });
  const name = screen.getByLabelText("Full name");
  expect(reset).toBeDisabled();
  await user.type(name, " Test");
  await user.click(reset);
  expect(name).toHaveValue("Ada");
  expect(reset).toBeDisabled();
});

it("cancelling or failing sign-out leaves local data intact", async () => {
  const user = userEvent.setup();
  const signOut = vi.fn().mockRejectedValue(new Error("Offline"));
  useAuthStore.setState({ signOut });
  const lines = useCartStore.getState().lines;
  render(<SettingsPanel />);
  const clear = screen.getByRole("button", { name: "Clear local copies" });
  await user.click(clear);
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("button", { name: "Cancel" }));
  expect(signOut).not.toHaveBeenCalled();
  await user.click(clear);
  await user.click(screen.getByRole("button", { name: "Clear and sign out" }));
  expect(signOut).toHaveBeenCalledOnce();
  expect(useCartStore.getState().lines).toBe(lines);
  expect(screen.getByRole("dialog")).toBeVisible();
});
