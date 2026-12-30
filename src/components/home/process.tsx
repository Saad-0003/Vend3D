"use client";

import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import styles from "./process.module.css";

export const SECTION_SCROLL_VH = 280;

const LazyArtboard = dynamic(() => import("./process-artboard").then((module) => module.Artboard), {
  ssr: false,
  loading: () => <div className={styles.artboard} aria-hidden="true" />,
});

const steps = [
  {
    number: "01",
    title: "Pick",
    body: "Choose a tee, cap, mug or bottle and pick a starting color.",
  },
  {
    number: "02",
    title: "Shape",
    body: "Adjust the finish, add artwork and rotate the preview to check its placement.",
  },
  {
    number: "03",
    title: "Own",
    body: "Save your design to your library or add it to your cart.",
  },
] as const;

const springSettings = { stiffness: 120, damping: 20 };

function useSceneProgress() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  const springProgress = useSpring(scrollYProgress, springSettings);
  const settled = useMotionValue(1);
  const reducedMotion = useReducedMotion();

  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px) and (min-height: 640px)");
    const update = () => setDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return {
    sectionRef,
    progress: reducedMotion || !desktop ? settled : springProgress,
    reducedMotion: Boolean(reducedMotion),
    desktop,
  };
}

function PickIllustration({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const pointer = useTransform(progress, [0.12, 0.24], [24, 0]);
  return (
    <svg className={styles.pickIllustration} viewBox="0 0 140 44" aria-hidden="true">
      <g fill="none" stroke="var(--muted)" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M5 13 15 7 Q20 15 25 7 L35 13 30 22 28 20V35H12V20L10 22Z" />
        <path
          d="M55 10H77V29Q77 34 72 34H60Q55 34 55 29ZM77 14H81C89 14 89 27 77 27"
          fill="var(--lime)"
          fillOpacity=".16"
          stroke="var(--lime)"
        />
        <path d="M111 6H123V13L127 19V35H107V19L111 13ZM111 12H123M108 20H126" />
      </g>
      <motion.path
        d="M69 21V40L74 35L79 42L82 40L78 33H85Z"
        fill="var(--lime)"
        stroke="var(--ink)"
        style={{ x: pointer }}
      />
    </svg>
  );
}

function ShapeIllustration({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const firstThumb = useTransform(progress, [0.37, 0.52, 0.68], [18, 94, 94]);
  const secondThumb = useTransform(progress, [0.37, 0.58, 0.68], [82, 45, 45]);

  return (
    <svg className={styles.shapeIllustration} viewBox="0 0 140 44" aria-hidden="true">
      {[12, 30].map((y, index) => (
        <g key={y}>
          <path
            d={`M12 ${y} H128`}
            stroke="var(--hairline-strong)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <motion.circle
            cx={index === 0 ? firstThumb : secondThumb}
            cy={y}
            r="5"
            fill="var(--ink)"
            stroke="var(--lime)"
            strokeWidth="2"
          />
        </g>
      ))}
    </svg>
  );
}

function OwnIllustration({
  progress,
  staticState,
}: {
  progress: ReturnType<typeof useSpring>;
  staticState: boolean;
}) {
  const ring = useTransform(progress, [0.68, 0.88, 0.94], [0, 0.9, 1]);
  const check = useTransform(progress, [0.78, 0.9, 0.96], [0, 0.9, 1]);

  return (
    <svg className={styles.ownIllustration} viewBox="0 0 44 44" aria-hidden="true">
      <motion.path
        d="M22 4 C31.8 4 39.5 11.6 39.5 21.5 C39.5 31.3 31.7 39.5 21.8 39.5 C12 39.5 4.5 31.7 4.5 21.8 C4.5 12 12.1 4.2 22 4Z"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="2"
        strokeLinecap="round"
        style={{ pathLength: staticState ? 1 : ring }}
      />
      <motion.path
        d="m14 22 5 5 11-12"
        fill="none"
        stroke="var(--ivory)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pathLength: staticState ? 1 : check }}
      />
    </svg>
  );
}

function LeaderLines({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const pick = useTransform(progress, [0.12, 0.2], [0, 1]);
  const shape = useTransform(progress, [0.37, 0.46], [0, 1]);
  const own = useTransform(progress, [0.68, 0.78], [0, 1]);

  return (
    <svg
      className={styles.leaders}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <motion.path
        d="M205 222 C290 222 290 350 360 350"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="1.5"
        strokeLinecap="round"
        style={{ pathLength: pick }}
      />
      <motion.circle cx="360" cy="350" r="4" fill="var(--lime)" style={{ opacity: pick }} />
      <motion.path
        d="M795 470 C710 470 710 500 640 500"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="1.5"
        strokeLinecap="round"
        style={{ pathLength: shape }}
      />
      <motion.circle cx="640" cy="500" r="4" fill="var(--lime)" style={{ opacity: shape }} />
      <motion.path
        d="M205 776 C290 776 290 650 360 650"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="1.5"
        strokeLinecap="round"
        style={{ pathLength: own }}
      />
      <motion.circle cx="360" cy="650" r="4" fill="var(--lime)" style={{ opacity: own }} />
    </svg>
  );
}

function StepCard({
  index,
  progress,
  desktop,
  reducedMotion,
}: {
  index: number;
  progress: ReturnType<typeof useSpring>;
  desktop: boolean;
  reducedMotion: boolean;
}) {
  const start = [0.1, 0.37, 0.68][index] ?? 0.1;
  const end = [0.37, 0.68, 0.95][index] ?? 0.37;
  const opacity = useTransform(
    progress,
    [0, start, start + 0.06, end - 0.04, end, 1],
    index < 2 ? [0, 0, 1, 1, 0.82, 0.82] : [0, 0, 1, 1, 1, 1],
  );
  const y = useTransform(progress, [start, start + 0.06], [32, 0]);
  const scale = useTransform(progress, [start, start + 0.06], [0.96, 1]);
  const blur = useTransform(progress, [start, start + 0.06], [8, 0]);
  const filter = useTransform(blur, (value) => `blur(${value}px)`);
  const borderColor = useTransform(
    progress,
    [start, start + 0.06, end, end + 0.04],
    ["rgba(198,241,53,0)", "rgba(198,241,53,.2)", "rgba(198,241,53,.2)", "rgba(255,255,255,.08)"],
  );
  const mini =
    index === 0 ? (
      <PickIllustration progress={progress} />
    ) : index === 1 ? (
      <ShapeIllustration progress={progress} />
    ) : (
      <OwnIllustration progress={progress} staticState={!desktop || reducedMotion} />
    );

  return (
    <motion.li
      className={`${styles.callout} ${styles[`callout${index + 1}`]}`}
      style={{
        opacity: reducedMotion || !desktop ? 1 : opacity,
        y: reducedMotion || !desktop ? 0 : y,
        scale: reducedMotion || !desktop ? 1 : scale,
        filter: reducedMotion || !desktop ? "blur(0px)" : filter,
        borderColor: reducedMotion || !desktop ? undefined : borderColor,
      }}
    >
      <div className={styles.calloutHeader}>
        <h3 className="lux-display">{steps[index]?.title}</h3>
        <span className={styles.number}>{steps[index]?.number}</span>
      </div>
      <div className={styles.illustrationWell}>{mini}</div>
      <p>{steps[index]?.body}</p>
    </motion.li>
  );
}

export function Process() {
  const { sectionRef, progress, reducedMotion, desktop } = useSceneProgress();
  const [nearbyMargin, setNearbyMargin] = useState<`${number}${"px" | "%"} 0px`>("150% 0px");
  useEffect(() => {
    const updateMargin = () => setNearbyMargin(`${Math.round(window.innerHeight * 1.5)}px 0px`);
    updateMargin();
    window.addEventListener("resize", updateMargin);
    return () => window.removeEventListener("resize", updateMargin);
  }, []);
  const nearby = useInView(sectionRef, { margin: nearbyMargin, once: true });
  const sectionStyle = { "--SECTION_SCROLL_VH": SECTION_SCROLL_VH } as CSSProperties;

  return (
    <section ref={sectionRef} className={styles.section} style={sectionStyle}>
      <div className={styles.stage}>
        <div className={styles.inner}>
          <header className={styles.heading}>
            <span className="lux-eyebrow">Three simple steps</span>
            <h2 className="lux-h2 lux-display">From 3D viewport to your studio.</h2>
          </header>

          <div className={styles.canvasStage}>
            <div className={styles.canvasRegion}>
              {nearby ? (
                <LazyArtboard progress={progress} />
              ) : (
                <div className={styles.artboard} aria-hidden="true" />
              )}
            </div>
            {desktop && !reducedMotion && nearby && <LeaderLines progress={progress} />}
            <ol className={styles.steps}>
              {steps.map((step, index) => (
                <StepCard
                  key={step.number}
                  index={index}
                  progress={progress}
                  desktop={desktop}
                  reducedMotion={reducedMotion}
                />
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
