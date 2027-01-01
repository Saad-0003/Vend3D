import { Section } from "@/components/home/section";

const benefits = [
  ["Start with one", "Try a single piece before planning a larger order."],
  ["Check every angle", "Rotate your product and see how artwork sits on the printable area."],
  ["Keep your designs", "Sign in to save a design, make a copy or order it again."],
];

export function Benefits() {
  return (
    <Section className="py-8 sm:py-12 lg:py-16">
      <ul className="grid gap-6 border-y border-white/15 py-8 md:grid-cols-3 lg:gap-8 lg:py-10">
        {benefits.map(([title, body]) => (
          <li key={title}>
            <h2 className="lux-display text-3xl text-[var(--ivory)]">{title}</h2>
            <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed md:mt-3 md:max-w-[34ch] lg:text-base text-[var(--muted)]">{body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
