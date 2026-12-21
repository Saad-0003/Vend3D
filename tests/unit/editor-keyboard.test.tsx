import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { SvgEditor } from "@/components/svg-editor/svg-editor";
import { getProductConfig } from "@/lib/products/config";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/lib/svg-editor/fonts", () => ({ prefetchFonts: vi.fn() }));

it("reserves shortcuts for the canvas and keeps editor controls keyboard operable", async () => {
  const user = userEvent.setup();
  const product = getProductConfig("heavyweight-boxy-tee")!;
  render(
    <SvgEditor
      product={product}
      zoneId={product.decal.zones[0]!.id}
      onClose={vi.fn()}
      onApply={vi.fn()}
      onPreview={vi.fn()}
    />,
  );
  const canvas = screen.getByRole("group", { name: "Artwork canvas" });
  const snap = screen.getByRole("button", { name: "Snap to grid" });
  snap.focus();
  await user.keyboard(" ");
  expect(snap).toHaveAttribute("aria-pressed", "false");
  const properties = screen.getByRole("tab", { name: /properties/i });
  properties.focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: /layers/i })).toHaveAttribute("aria-selected", "true");
  const name = screen.getByLabelText("Design name");
  expect(fireEvent.keyDown(name, { key: "ArrowRight" })).toBe(true);
  canvas.focus();
  expect(fireEvent.keyDown(canvas, { key: "ArrowRight" })).toBe(false);
  await user.keyboard("[Space>]");
  expect(screen.getByRole("button", { name: /hold Space/ })).toHaveAttribute("aria-pressed", "true");
  await user.tab();
  expect(screen.getByRole("button", { name: /hold Space/ })).toHaveAttribute("aria-pressed", "false");
});
