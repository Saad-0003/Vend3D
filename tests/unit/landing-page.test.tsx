import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import HomePage from "@/app/page";

afterEach(cleanup);

describe("landing page", () => {
  it("renders the hero headline and both calls to action", () => {
    render(<HomePage />);

    const headline = screen.getByRole("heading", { level: 1 });
    expect(headline).toHaveTextContent("See it.");
    expect(headline).toHaveTextContent("Shape it.");
    expect(headline).toHaveTextContent("Own it.");
    expect(screen.getByRole("link", { name: "Start designing" })).toHaveAttribute(
      "href",
      "/products/heavyweight-boxy-tee?color=signal",
    );
    expect(screen.getByRole("link", { name: "Browse all products" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("button", { name: "Change shirt color" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pause spin|rotate|ivory|onyx/i })).toBeNull();
    expect(screen.queryByText(/\bdemo\b|poly by google/i)).toBeNull();
    // The poster is covered by the shirt outline until the GLB resolves.
    expect(screen.getByTestId("shirt-loader")).toHaveClass("opacity-100");
  });

  it("renders every landing section", () => {
    render(<HomePage />);

    expect(screen.queryByText("Heavyweight Cotton")).toBeNull();
    expect(screen.getByText("Choose your product.")).toBeInTheDocument();
    expect(screen.getByText("From 3D viewport to your studio.")).toBeInTheDocument();
    expect(screen.getByText("Start with one")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all reviews" })).toHaveAttribute("href", "/reviews");
    expect(screen.getByRole("link", { name: "Open the studio" })).toHaveAttribute("href", "/studio");
    expect(screen.queryByText(/2,000\+ makers|carbon neutral dispatch/i)).not.toBeInTheDocument();
    // Shop sits directly under the hero and is the smooth-scroll target.
    expect(document.getElementById("shop")).toBeInTheDocument();
  });

  it("no longer renders the reviews section", () => {
    render(<HomePage />);

    expect(screen.queryByText("Verified studio builds.")).not.toBeInTheDocument();
    expect(screen.queryByText("Based on 2,480 verified builds globally")).not.toBeInTheDocument();
  });

  it("renders the featured collection placeholders with prices", () => {
    render(<HomePage />);

    // Each card's media link is labelled with the bare product name; the swatch
    // links repeat it as "<name> — <colorway>". A string `name` matcher matches
    // the full accessible name, so this picks the media link only.
    for (const name of [
      "Heavyweight Boxy Tee",
      "Luna Glazed Mug",
      "Structured 6-Panel Cap",
      "Insulated Steel Bottle",
    ]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/products\//) as unknown as string,
      );
    }
    expect(screen.getByText("$48.00")).toBeInTheDocument();
    expect(screen.getByText("$42.00")).toBeInTheDocument();
  });

  it("removed the precision section and its controls", () => {
    render(<HomePage />);

    for (const gone of ["Built for tactile perfection.", "Precision color", "Material physics"]) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
    }
  });

  it("opens Studio from the hero CTA and points a swatch at the colour query param", () => {
    render(<HomePage />);

    expect(screen.getByRole("link", { name: "Start designing" })).toHaveAttribute(
      "href",
      "/products/heavyweight-boxy-tee?color=signal",
    );
    expect(screen.getByRole("link", { name: "Browse all products" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("link", { name: "Heavyweight Boxy Tee — Onyx" })).toHaveAttribute(
      "href",
      expect.stringContaining("?color=onyx") as unknown as string,
    );
  });

  it("renders the three how-it-works steps", () => {
    render(<HomePage />);

    for (const step of ["Pick", "Shape", "Own"]) {
      expect(screen.getByRole("heading", { name: step })).toBeInTheDocument();
    }
  });
});
