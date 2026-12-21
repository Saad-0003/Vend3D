import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Production times",
  description:
    "Follow a demo order from confirmation to order history without waiting for production.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Production times"
      title="What happens after checkout."
      intro="Follow a demo order from confirmation to order history without waiting for production."
      topics={[
        [
          "confirmation",
          "Check your confirmation",
          "Use the order number to match the confirmation with your order history. Check the quantity, design and delivery option.",
        ],
        [
          "timeline",
          "Read the timeline",
          "Production and shipping stages illustrate a possible workflow. The demo creates no manufacturing job or delivery deadline.",
        ],
        [
          "reorder",
          "Try another run",
          "Open Orders and choose Reorder to bring available items back to the cart. Check current prices before repeating checkout.",
        ],
      ]}
    />
  );
}
