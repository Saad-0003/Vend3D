import { fireEvent, render, screen } from "@testing-library/react";
import { Pen } from "lucide-react";
import { expect, it, vi } from "vitest";
import { useActiveTool, Workspace } from "@/components/ui/workspace";

it("only signals placement while Artwork is open", () => {
  function Preview() {
    return <output>{useActiveTool() === "decal" ? "Still" : "Moving"}</output>;
  }
  render(<Workspace header="Studio" tools={[
    { id: "decal", label: "Artwork", icon: Pen, content: "Print" },
    { id: "colour", label: "Color", icon: Pen, content: "Swatches" },
  ]}><Preview /></Workspace>);
  const artwork = screen.getByRole("button", { name: "Artwork" });
  fireEvent.click(artwork);
  expect(screen.getByRole("status")).toHaveTextContent("Still");
  fireEvent.click(screen.getByRole("button", { name: "Color" }));
  expect(screen.getByRole("status")).toHaveTextContent("Moving");
  fireEvent.click(artwork);
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByRole("status")).toHaveTextContent("Moving");
});

it("keeps a single canvas and preserves field edits across panels and dismissal", () => {
  const media = vi.spyOn(window, "matchMedia").mockReturnValue({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  } as unknown as MediaQueryList);
  const view = render(<Workspace header="Studio" defaultTool="text" tools={[
    { id: "text", label: "Text", icon: Pen, content: <input aria-label="Name" /> },
    { id: "color", label: "Color", icon: Pen, content: "Swatches" },
  ]}><canvas /></Workspace>);
  const canvas = view.container.querySelector("canvas");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Studio" } });
  const color = screen.getByRole("button", { name: "Color" });
  fireEvent.click(color);
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.keyDown(screen.getByRole("button", { name: "Done" }), { key: "Escape" });
  expect(document.activeElement).toBe(color);
  expect(screen.queryByRole("complementary")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Text" }));
  expect(screen.getByDisplayValue("Studio")).toBeTruthy();
  expect(view.container.querySelector("canvas")).toBe(canvas);
  media.mockRestore();
});

it("keeps an inspector open when Escape belongs to an input method", () => {
  render(<Workspace header="Studio" tools={[
    { id: "text", label: "Lettering", icon: Pen, content: <input aria-label="Inscription" /> },
  ]}><canvas /></Workspace>);
  fireEvent.click(screen.getByRole("button", { name: "Lettering" }));
  const input = screen.getByRole("textbox", { name: "Inscription" });
  fireEvent.keyDown(input, { key: "Escape", isComposing: true });
  expect(input).toBeVisible();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).not.toBeVisible();
});
