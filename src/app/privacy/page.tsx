import type { Metadata } from "next";

import { DemoGuide } from "@/components/info/demo-guide";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "Use sample shipping details and test artwork. Signing in and saving work can create real records.",
};

export default function Page() {
  return (
    <DemoGuide
      eyebrow="Privacy"
      title="What the demo stores."
      intro="Use sample shipping details and test artwork. Signing in and saving work can create real records."
      policy
      topics={[
        [
          "what-we-handle",
          "Your account and designs",
          "Supabase handles sign-in. Saved designs, uploaded artwork, cart items and orders can be linked to your account on the server. Orders include shipping details. Addresses you save in your profile stay in your account. Uploaded artwork is stored privately. Preview thumbnails and profile photos can have public URLs. Use sample images you are comfortable sharing.",
        ],
        [
          "how-we-use-it",
          "Demo payment",
          "Use only the test card shown at checkout. Card number, expiry and security code stay in the browser. The order can include the card brand and last four digits.",
        ],
        [
          "cookies-and-storage",
          "On this device",
          "Cookies maintain your session. The browser can also keep drafts and local copies of your shopping data. Sign out on shared devices. Clearing local copies removes this account’s browser drafts and leaves server records in place. Download editable artwork before clearing it.",
        ],
        [
          "retention-and-contact",
          "Managing data",
          "The demo has no self-service account deletion or published retention schedule. Avoid uploading private files or entering sensitive personal information.",
        ],
      ]}
    />
  );
}
