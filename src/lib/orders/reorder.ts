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
