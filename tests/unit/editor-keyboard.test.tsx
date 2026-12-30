import { createDocument, nodeDefaults, pasteNodes } from "@/lib/svg-editor/model";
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
  const properties = screen.getByRole("button", { name: "Edit" });
  properties.focus();
  await user.keyboard("{Enter}");
  expect(properties).toHaveAttribute("aria-expanded", "true");
  await user.click(screen.getByRole("button", { name: "Layers" }));
  expect(properties).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("complementary", { name: "Layers" })).toBeVisible();
  const name = screen.getByLabelText("Design name");
  expect(fireEvent.keyDown(name, { key: "ArrowRight" })).toBe(true);
  canvas.focus();
  expect(fireEvent.keyDown(canvas, { key: "ArrowRight" })).toBe(false);
  await user.keyboard("[Space>]");
  expect(screen.getByRole("button", { name: /hold Space/ })).toHaveAttribute("aria-pressed", "true");
  await user.tab();
  expect(screen.getByRole("button", { name: /hold Space/ })).toHaveAttribute("aria-pressed", "false");
});

it("pastes the entire selection once with independent identities and relative positions", () => {
  const doc = createDocument("tee", "front", 900, 900);
  const items = [nodeDefaults("rect", { x: 10, y: 20 }), nodeDefaults("ellipse", { x: 40, y: 80 })];
  const next = pasteNodes(doc, items);
  expect(next.nodes.map((item) => item.x)).toEqual([34, 64]);
  expect(new Set([...items, ...next.nodes].map((item) => item.id)).size).toBe(4);
  expect(doc.nodes).toHaveLength(0);
});
