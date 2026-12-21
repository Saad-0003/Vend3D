import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Terms of service",
  description:
    "Explore the studio and simulate an order. No purchase, production or shipment takes place.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Terms of service"
      title="Using the demo storefront."
      intro="Explore the studio and simulate an order. No purchase, production or shipment takes place."
      policy
      topics={[
        [
          "accounts",
          "Signing in",
          "You can explore products as a guest. Sign in to save designs, use the cart and review orders. Keep your sign-in details private.",
        ],
        [
          "artwork",
          "Working with artwork",
          "Choose files you have permission to use. Check placement and scale from several angles. The preview illustrates your design and colors can vary across displays.",
        ],
        [
          "pricing",
          "Reviewing an order",
          "Prices and delivery fees illustrate the checkout flow. Check the latest total before submitting and use the provided test card. The demo records your order without taking payment.",
        ],
      ]}
    />
  );
}
