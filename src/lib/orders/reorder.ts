import { configurationKey } from "@/lib/products/customization";
import { formatCents } from "@/lib/format";
import { toast } from "sonner";

import type { OrderRecord } from "@/lib/checkout/order";
import { useCatalogStore } from "@/stores/catalog-store";
import { useCartStore } from "@/stores/cart-store";

/** Validate the whole selection before adding any lines to the cart. */
export function reorderOrder(order: OrderRecord): void {
  const { addLine, setDrawerOpen } = useCartStore.getState();

  const { products, hydrated } = useCatalogStore.getState();
  if (!hydrated) {
    toast("Checking product availability. Try again in a moment.");
    return;
  }
  const lines = order.items.map((item) => ({
    item,
    product: products.find((product) => product.id === item.slug),
  }));
  if (lines.some(({ product }) => !product)) {
    toast.error("A product is unavailable. Open the shop to choose a replacement.");
    return;
  }
  const totals = new Map(useCartStore.getState().lines.map((line) => [configurationKey(line.configuration), line.qty]));
  let previous = 0;
  let current = 0;
  for (const { item, product } of lines) {
    const key = configurationKey(item.configuration);
    const qty = (totals.get(key) ?? 0) + item.qty;
    totals.set(key, qty);
    if (qty > 10 || totals.size > 50 || (item.configuration.decal && !item.configuration.decal.assetId)) {
      toast.error("Check quantities and reconnect older artwork in Studio before reordering.");
      return;
    }
    previous += item.qty * item.unitCents;
    current += item.qty * product!.priceCents;
  }
  if (lines.some(({ item, product }) => item.unitCents !== product!.priceCents) &&
    !window.confirm(`Prices have changed. Items previously cost ${formatCents(previous)} and now cost ${formatCents(current)}. Add at the current prices?`)) return;
  for (const { item, product } of lines) {
    addLine({
      slug: item.slug,
      name: product!.name,
      configuration: item.configuration,
      thumbnail: item.thumbnail ?? "",
      qty: item.qty,
      unitCents: product!.priceCents,
    });
  }

  setDrawerOpen(true);
  toast("Back in your cart", {
    description: `${order.itemCount} item${order.itemCount === 1 ? "" : "s"} from ${order.id}.`,
  });
}
