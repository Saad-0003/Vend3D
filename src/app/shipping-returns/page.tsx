import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Shipping & Returns",
  description: "Your shipping selection changes the example total. No parcel will be sent.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Shipping &amp; Returns"
      title="Delivery in demo checkout."
      intro="Your shipping selection changes the example total. No parcel will be sent."
      policy
      topics={[
        [
          "shipping",
          "Choosing delivery",
          "Enter sample details. Compare the displayed shipping costs, then check the order summary before confirming.",
        ],
        [
          "production-and-dispatch",
          "After confirmation",
          "Order history shows the simulated status and the address you entered. There is no carrier tracking or physical delivery.",
        ],
        [
          "returns",
          "Returns and refunds",
          "No goods or funds change hands, so the demo has no return or refund process. To try another version, edit a saved design in the studio.",
        ],
      ]}
    />
  );
}
