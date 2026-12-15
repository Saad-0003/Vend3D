import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ShirtLoader } from "@/components/home/shirt-loader";

afterEach(cleanup);

describe("hero shirt loader", () => {
  it("draws an accessible shirt outline while the model loads", () => {
    render(<ShirtLoader visible />);

    const loader = screen.getByTestId("shirt-loader");
    expect(loader).toHaveClass("opacity-100");
    expect(loader).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByText("Preparing 3D preview")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparing the interactive 3D preview",
    );
    const outline = loader.querySelector(".shirt-outline");
    expect(outline).toBeTruthy();
    expect(outline?.getAttribute("pathLength")).toBe("1");
    expect(loader.querySelector(".shirt-sheen")).toBeTruthy();
  });

  it("fades out and stops announcing once the model is ready", () => {
    render(<ShirtLoader visible={false} />);

    expect(screen.getByTestId("shirt-loader")).toHaveClass("opacity-0");
    expect(screen.getByTestId("shirt-loader")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
