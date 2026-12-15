import type { Metadata } from "next";

import { OrderScreen } from "@/components/order/order-screen";
import { getOrderServer } from "@/server/actions/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order",
  description: "Your demo order confirmation — no money was charged.",
};

type Params = Promise<{ id: string }>;

export default async function OrderPage({ params }: { params: Params }) {
  const { id } = await params;
  // Ownership-checked DB read on the server: a bookmarked confirmation link
  // works in a fresh browser, not only in the one that placed the order.
  const initialOrder = await getOrderServer(id);
  return <OrderScreen id={id} initialOrder={initialOrder} />;
}
