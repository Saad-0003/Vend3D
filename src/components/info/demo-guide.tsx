import { InfoPage, type InfoSection } from "./info-page";
import { InfoLink } from "./info-blocks";

type GuideProps = {
  eyebrow: string;
  title: string;
  intro: string;
  topics: [id: string, heading: string, description: string, action?: { href: string; label: string }][];
  faq?: [question: string, answer: string][];
  policy?: boolean;
};

export function DemoGuide({ eyebrow, title, intro, topics, faq, policy }: GuideProps) {
  const sections: InfoSection[] = topics.map(([id, heading, description, action]) => ({
    id,
    title: heading,
    blocks: [{ kind: "prose", body: (
      <>
        <p>{description}</p>
        {action && <InfoLink href={action.href}>{action.label}</InfoLink>}
      </>
    ) }],
  }));
  if (faq) {
    sections.push({
      id: "faq",
      title: "Common questions",
      blocks: [{ kind: "faq", items: faq.map(([q, a]) => ({ q, a: <p>{a}</p> })) }],
    });
  }

  return (
    <InfoPage
      eyebrow={eyebrow}
      title={title}
      intro={intro}
      sections={sections}
      closing={
        policy
          ? undefined
          : {
              title: "Try it in the studio.",
              body: "Choose a product and explore its colors and finishes.",
              label: "Start designing",
              href: "/studio",
            }
      }
      closingNote={
        policy && (
          <nav aria-label="Demo guides" className="flex flex-wrap gap-x-6 gap-y-3">
            <InfoLink href="/privacy">Privacy Policy</InfoLink>
            <InfoLink href="/terms">Terms of Service</InfoLink>
            <InfoLink href="/shipping-returns">Shipping &amp; Returns</InfoLink>
            <InfoLink href="/contact">Help &amp; contact</InfoLink>
          </nav>
        )
      }
    />
  );
}
