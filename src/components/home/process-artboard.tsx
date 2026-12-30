"use client";

import { motion, useMotionValueEvent, useSpring, useTransform } from "framer-motion";
import { useRef } from "react";

import { CanvasPainting } from "./canvas-painting";
import styles from "./process.module.css";

const gridPanes = [0, 1, 2, 3];
const springSettings = { stiffness: 120, damping: 20 };
const handlePoints: [number, number][] = [
  [109, 112],
  [251, 112],
  [393, 112],
  [109, 226],
  [393, 226],
  [109, 342],
  [251, 342],
  [393, 342],
];

function GridPane({ index, progress }: { index: number; progress: ReturnType<typeof useSpring> }) {
  const start = 0.008 + index * 0.025;
  const opacity = useTransform(progress, [start, start + 0.045], [0, 1]);
  const x = (index % 2) * 260;
  const y = Math.floor(index / 2) * 260;
  return (
    <motion.rect
      x={x}
      y={y}
      width="260"
      height="260"
      fill="url(#artboard-dot-grid)"
      clipPath={`url(#artboard-grid-pane-${index})`}
      style={{ opacity }}
    />
  );
}

function CropMark({
  path,
  directionX,
  directionY,
  progress,
}: {
  path: string;
  directionX: -1 | 1;
  directionY: -1 | 1;
  progress: ReturnType<typeof useSpring>;
}) {
  const pathLength = useTransform(progress, [0, 0.1], [0, 1]);
  const offset = useTransform(progress, [0, 0.1, 0.68, 0.95], [24, 0, 0, -12]);
  const x = useTransform(offset, (value) => value * directionX);
  const y = useTransform(offset, (value) => value * directionY);
  return (
    <motion.path
      className={styles.cropMark}
      d={path}
      fill="none"
      stroke="var(--lime)"
      strokeWidth="1.5"
      strokeLinecap="round"
      style={{ pathLength, x, y }}
    />
  );
}

export function Artboard({ progress }: { progress: ReturnType<typeof useSpring> }) {
  const frame = useTransform(progress, [0, 0.1], [0, 1]);
  const rulers = useTransform(progress, [0.02, 0.1], [0, 1]);
  const selectionOpacity = useTransform(progress, [0.18, 0.24, 0.66, 0.72], [0, 1, 1, 0]);
  const stampProgress = useTransform(progress, [0.68, 0.84, 0.94], [0, 0.95, 1]);
  const stampScale = useTransform(progress, [0.68, 0.79, 0.84], [0.62, 1.08, 1]);
  const exportOpacity = useTransform(progress, [0.8, 0.86, 0.95], [0, 1, 1]);
  const exportY = useTransform(progress, [0.8, 0.86], [8, 0]);
  const cursorXTarget = useTransform(
    progress,
    [0, 0.12, 0.2, 0.34, 0.42, 0.46, 0.68, 0.8, 1],
    [142, 142, 198, 198, 352, 350, 350, 350, 350],
  );
  const cursorYTarget = useTransform(
    progress,
    [0, 0.12, 0.2, 0.34, 0.42, 0.54, 0.68, 0.8, 1],
    [274, 274, 194, 194, 168, 352, 352, 350, 350],
  );
  const cursorX = useSpring(cursorXTarget, springSettings);
  const cursorY = useSpring(cursorYTarget, springSettings);
  const cursorOpacity = useTransform(progress, [0.1, 0.16, 0.63, 0.68], [0, 1, 1, 0]);
  const clickOne = useTransform(progress, [0.19, 0.23, 0.3], [0, 1, 0]);
  const clickTwo = useTransform(progress, [0.43, 0.48, 0.54], [0, 1, 0]);
  const clickThree = useTransform(progress, [0.65, 0.7, 0.77], [0, 1, 0]);
  const coordinateRef = useRef<SVGTextElement>(null);
  const coordinateValue = useRef({ x: 142, y: 274 });

  useMotionValueEvent(cursorX, "change", (x) => {
    coordinateValue.current.x = x;
    if (coordinateRef.current) {
      coordinateRef.current.textContent = `X ${Math.round(x)} Y ${Math.round(coordinateValue.current.y)}`;
    }
  });
  useMotionValueEvent(cursorY, "change", (y) => {
    coordinateValue.current.y = y;
    if (coordinateRef.current) {
      coordinateRef.current.textContent = `X ${Math.round(coordinateValue.current.x)} Y ${Math.round(y)}`;
    }
  });

  return (
    <div className={styles.artboard} aria-hidden="true">
      <svg className={styles.artboardSvg} viewBox="0 0 520 520">
        <defs>
          <pattern id="artboard-dot-grid" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".55" fill="var(--ivory)" fillOpacity=".06" />
          </pattern>
          {gridPanes.map((index) => (
            <clipPath id={`artboard-grid-pane-${index}`} key={index}>
              <rect
                x={(index % 2) * 260}
                y={Math.floor(index / 2) * 260}
                width="260"
                height="260"
              />
            </clipPath>
          ))}
        </defs>
        {gridPanes.map((index) => (
          <GridPane key={index} index={index} progress={progress} />
        ))}

        <motion.g className={styles.rulers} style={{ opacity: rulers }}>
          <path
            d="M82 52 H438 M52 82 V438"
            fill="none"
            stroke="var(--hairline-strong)"
            strokeWidth="1"
          />
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <path
                d={`M${82 + tick * 89} 48 V57 M48 ${82 + tick * 89} H57`}
                stroke="var(--faint)"
                strokeWidth="1"
              />
              <text x={82 + tick * 89} y="42" textAnchor="middle">
                {tick * 128}
              </text>
              <text x="40" y={85 + tick * 89} textAnchor="end">
                {tick * 128}
              </text>
            </g>
          ))}
        </motion.g>

        <motion.path
          d="M28 1 H492 Q519 1 519 28 V492 Q519 519 492 519 H28 Q1 519 1 492 V28 Q1 1 28 1Z"
          fill="none"
          stroke="var(--hairline-strong)"
          strokeWidth="1"
          style={{ pathLength: frame }}
        />
        <CropMark path="M32 56 V32 H56" directionX={-1} directionY={-1} progress={progress} />
        <CropMark path="M488 56 V32 H464" directionX={1} directionY={-1} progress={progress} />
        <CropMark path="M32 464 V488 H56" directionX={-1} directionY={1} progress={progress} />
        <CropMark path="M488 464 V488 H464" directionX={1} directionY={1} progress={progress} />

        <CanvasPainting progress={progress} />
        <motion.rect
          x="109"
          y="112"
          width="284"
          height="230"
          fill="none"
          stroke="var(--lime)"
          strokeOpacity=".72"
          strokeWidth="1"
          strokeDasharray="4 5"
          style={{ opacity: selectionOpacity }}
        />
        {handlePoints.map(([x, y]) => (
          <motion.rect
            key={`${x}-${y}`}
            x={x - 4}
            y={y - 4}
            width="8"
            height="8"
            rx="1"
            fill="var(--lime)"
            stroke="var(--ink)"
            strokeWidth="1"
            style={{ opacity: selectionOpacity }}
          />
        ))}

        <motion.circle
          cx="198"
          cy="194"
          r="13"
          fill="none"
          stroke="var(--lime)"
          strokeWidth="1.5"
          style={{ scale: clickOne, originX: "198px", originY: "194px" }}
        />
        <motion.circle
          cx="352"
          cy="168"
          r="13"
          fill="none"
          stroke="var(--lime)"
          strokeWidth="1.5"
          style={{ scale: clickTwo, originX: "352px", originY: "168px" }}
        />
        <motion.circle
          cx="352"
          cy="352"
          r="13"
          fill="none"
          stroke="var(--lime)"
          strokeWidth="1.5"
          style={{ scale: clickThree, originX: "352px", originY: "352px" }}
        />

        <motion.g style={{ x: cursorX, y: cursorY, opacity: cursorOpacity }}>
          <path
            d="M0 0 V22 L6 16 L12 25 L16 22 L10 13 L20 12Z"
            fill="var(--lime)"
            stroke="var(--ink)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </motion.g>
        <motion.g
          style={{ opacity: stampProgress, scale: stampScale, originX: "65px", originY: "451px" }}
        >
          <circle cx="65" cy="451" r="14" fill="var(--lime)" />
          <motion.path
            d="m58 451 5 5 9-10"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ pathLength: stampProgress }}
          />
        </motion.g>
        <motion.text
          x="90"
          y="456"
          className={styles.exportLabel}
          style={{ opacity: exportOpacity, y: exportY }}
        >
          SAVED
        </motion.text>
        <text ref={coordinateRef} x="452" y="456" textAnchor="end" className={styles.coordinate}>
          X 142 Y 274
        </text>
      </svg>
    </div>
  );
}
