import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { OrderScreen } from "@/components/order/order-screen";
import { OrderTimeline } from "@/components/order/order-timeline";
import { buildOrderRecord } from "@/lib/checkout/order";
import { defaultConfiguration } from "@/lib/products/configuration";
import { getProductConfig } from "@/lib/products/config";
import { useCartStore } from "@/stores/cart-store";
import { useOrdersStore } from "@/stores/orders-store";

/**
 * `/order/[id]` states (docs/DESIGN.md rule 12: loading, empty and error ship
 * with every screen). The found case also pins the page's contract: the serif
 * line, the mono order number, the timeline stages and both CTAs.
 */

const configuration = defaultConfiguration(getProductConfig("heavyweight-boxy-tee")!);

const ORDER_ID = "ord-test-confirmation";

const order = buildOrderRecord({
  id: ORDER_ID,
  checkoutKey: "checkout-key-1",
  createdAt: "2026-03-01T10:00:00.000Z",
  lines: [
    {
      id: "line-1",
      slug: "heavyweight-boxy-tee",
      name: "Heavyweight Boxy Tee",
      configuration,
      thumbnail: "data:image/png;base64,AAAA",
      qty: 2,
      unitCents: 4800,
    },
  ],
  address: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    address: "House 12, Street 4, Gulberg",
    city: "Lahore",
    province: "Punjab",
    postalCode: "54000",
  },
  shippingMethodId: "express",
  cardBrand: "VISA",
  cardLast4: "4242",
});

beforeEach(() => {
  useCartStore.setState({ lines: [], hydrated: false });
  useOrdersStore.setState({ orders: [order], hydrated: true });
});

describe("OrderScreen", () => {
  it("shows a loading skeleton before hydration", () => {
    // Freeze `hydrated` so the screen stays in its loading branch.
    useOrdersStore.setState({ hydrated: false, hydrate: vi.fn() });

    render(<OrderScreen id={ORDER_ID} />);

    expect(screen.getByRole("status", { name: "Loading order" })).toBeInTheDocument();
  });

  it("shows the not-found state for an unknown id", () => {
    render(<OrderScreen id="ord-does-not-exist" />);

    expect(screen.getByRole("heading", { name: "Order not found." })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your order is in production." })).not.toBeInTheDocument();
  });

  it("renders the confirmation copy, order number and dispatch promise", () => {
    render(<OrderScreen id={ORDER_ID} />);

    expect(screen.getByRole("heading", { name: "Your order is in production." })).toBeInTheDocument();
    expect(screen.getByText("A demo confirmation, no real charge was made.")).toBeInTheDocument();
    // Order number in mono.
    // The print-only receipt repeats the order number in its barcode caption.
    expect(screen.getAllByText(ORDER_ID)[0]).toBeInTheDocument();
    expect(screen.getByText("Dispatch within 48 hours")).toBeInTheDocument();
  });

  it("still finds the order at the checkout id after the DB assigns a new id", () => {
    useOrdersStore.setState({
      orders: [{ ...order, id: "uuid-from-db", localId: ORDER_ID }],
      hydrated: true,
    });

    render(<OrderScreen id={ORDER_ID} />);

    expect(screen.getByRole("heading", { name: "Your order is in production." })).toBeInTheDocument();
    expect(screen.getAllByText("uuid-from-db")[0]).toBeInTheDocument();
  });

  it("tells the shopper when unavailable cart lines were left out", () => {
    useOrdersStore.setState({
      orders: [{ ...order, excludedItemCount: 2 }],
      hydrated: true,
    });

    render(<OrderScreen id={ORDER_ID} />);

    expect(screen.getByText(/2 items were no longer available/)).toBeInTheDocument();
  });

  it("shows the demo fulfilment stages with only the current one active", () => {
    render(<OrderScreen id={ORDER_ID} />);

    const progress = screen.getByRole("list", { name: "Order progress" });
    const stages = within(progress).getAllByRole("listitem");
    expect(stages.map((li) => li.textContent)).toEqual(["Placed", "Processing", "Shipped", "Delivered"]);

    // The first stage is the active one; the rest stay dim because the record
    // only attests to "Placed" until the admin advances it (U6).
    const dots = within(progress).getAllByRole("listitem").map((li) => li.querySelector("[data-active]"));
    expect(dots[0]).toHaveAttribute("data-active", "true");
    expect(dots[0]!.className).toContain("bg-[var(--lime)]");
    expect(dots[1]).toHaveAttribute("data-active", "false");
    expect(dots[1]!.className).toContain("bg-[var(--surface-3)]");
  });

  it("retires stages as the admin advances the status (U6)", () => {
    render(<OrderTimeline status="Shipped" />);

    const progress = screen.getByRole("list", { name: "Order progress" });
    const dots = within(progress).getAllByRole("listitem").map((li) => li.querySelector("[data-active]"));
    expect(dots.map((dot) => dot!.getAttribute("data-active"))).toEqual([
      "false",
      "false",
      "true",
      "false",
    ]);
  });

  it("replaces the ladder with an honest cancelled note", () => {
    render(<OrderTimeline status="Cancelled" />);

    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Order progress" })).not.toBeInTheDocument();
  });

  it("summarises the order with items, chips, address and integer-cent totals", () => {
    render(<OrderScreen id={ORDER_ID} />);

    const summary = screen.getByRole("region", { name: "Order summary" });
    expect(within(summary).getByText("Heavyweight Boxy Tee")).toBeInTheDocument();
    expect(within(summary).getByText("Qty 2 · $48.00 each")).toBeInTheDocument();
    expect(within(summary).getByText("Ayesha Khan")).toBeInTheDocument();
    expect(within(summary).getByText("Visa ending 4242")).toBeInTheDocument();
    // Express adds $9.00 to the $96.00 subtotal.
    expect(within(summary).getByText("$105.00")).toBeInTheDocument();
  });

  it("offers both CTAs pointing at real routes", () => {
    render(<OrderScreen id={ORDER_ID} />);

    expect(screen.getByRole("link", { name: "Back to shop" })).toHaveAttribute("href", "/shop");
    expect(screen.getByRole("link", { name: "View designs" })).toHaveAttribute("href", "/designs");
  });
});
