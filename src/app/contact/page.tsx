import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Help & contact",
  description:
    "The demo has no staffed inbox or contact form. Try these steps if your design or order looks wrong.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Help &amp; contact"
      title="Help with the studio."
      intro="The demo has no staffed inbox or contact form. Try these steps if your design or order looks wrong."
      topics={[
        [
          "preview",
          "The model will not load",
          "Check your connection and retry the preview. If your browser cannot show 3D content, try another device with WebGL support.",
          { href: "/studio", label: "Open the studio" },
        ],
        [
          "designs",
          "A saved design is missing",
          "Check which account you signed in with and reopen Designs. For an unsaved draft, return to the original browser and product before clearing any site data.",
          { href: "/designs", label: "Check saved designs" },
        ],
        [
          "cart",
          "Checkout is waiting for my cart",
          "Reconnect and choose Retry sync in your cart. Review the items and total before placing the order again.",
          { href: "/cart", label: "Review my cart" },
        ],
        [
          "orders",
          "I lost my confirmation",
          "Open Orders from your account and check the latest order number before trying checkout again. Demo orders do not generate a payment or shipment.",
          { href: "/orders", label: "Find an order" },
        ],
      ]}
    />
  );
}
