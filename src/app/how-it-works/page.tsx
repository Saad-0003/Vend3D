import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "How it works",
  description: "Compare products, preview a design in 3D and try the demo checkout.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="How it works"
      title="From a blank to your own design."
      intro="Compare products, preview a design in 3D and try the demo checkout."
      topics={[
        [
          "the-short-version",
          "Choose a starting point",
          "Use Shop to compare products and prices. If you already know what to customize, open Studio and choose a blank.",
        ],
        [
          "step-by-step",
          "See every side",
          "Pick a color and drag the model to rotate it. Check the finish in the light, then zoom in to inspect small details.",
        ],
        [
          "how-artwork-is-applied",
          "Place your artwork",
          "Choose an available decoration area and add your artwork or text. Options vary by product. Use the preview to check the scale and undo a change if needed.",
        ],
        [
          "proofing",
          "Save a version",
          "Sign in to save a design. Duplicate it in Designs to compare another version without changing the first.",
        ],
        [
          "fulfilment",
          "Try checkout",
          "Add a design to your cart, confirm the quantity and choose a delivery option. Use the test card shown at checkout. No payment or shipment occurs.",
        ],
      ]}
      faq={[
        [
          "Can I try the studio without signing in?",
          "Yes. Sign in when you want to save a version or add it to your cart.",
        ],
        [
          "Why is my preview a still image?",
          "Interactive previews need WebGL and a loaded model. Check your connection and retry on a supported device.",
        ],
        [
          "Can I repeat an order?",
          "Choose Reorder in Orders and review the current prices in your cart.",
        ],
      ]}
    />
  );
}
