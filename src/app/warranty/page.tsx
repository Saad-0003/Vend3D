import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Warranty",
  description:
    "This demo provides a digital preview. There is no physical product or warranty service.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Warranty"
      title="Check your design before checkout."
      intro="This demo provides a digital preview. There is no physical product or warranty service."
      topics={[
        [
          "what-is-covered",
          "Review the preview",
          "Rotate the product and zoom in on the edges of your artwork. Check each side for clipping, spelling and contrast.",
        ],
        [
          "report-a-fault",
          "If the preview looks wrong",
          "Reset the camera and check the selected color. If you see a still image, try again in a browser with WebGL enabled before judging the result.",
        ],
      ]}
    />
  );
}
