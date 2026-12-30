import { useRef } from "react";
import { motion, useMotionValueEvent, useTransform, type MotionValue } from "framer-motion";

// Shared coordinates keep the tip of the brush on the edge of the painted hills.
export function CanvasPainting({ progress }: { progress: MotionValue<number> }) {
  const setup = useTransform(progress, [0, 0.14], [0.45, 1]);
  const lift = useTransform(progress, [0, 0.17], [14, 0]);
  const sky = useTransform(progress, [0.24, 0.43], [0, 1]);
  const width = useTransform(progress, [0.37, 0.68], [0, 224]);
  const ink = useTransform(progress, [0.62, 0.77], [0, 1]);
  const brush = useTransform(progress, [0.3, 0.38], [0, 1]);
  const x = useTransform(progress, [0.37, 0.68, 0.81], [139, 363, 321]);
  const y = useTransform(progress, [0.37, 0.46, 0.56, 0.68, 0.81], [249, 217, 253, 205, 353]);
  const rotate = useTransform(progress, [0.37, 0.55, 0.68, 0.81], [38, 25, 18, 31]);
  const size = useTransform(progress, [0.37, 0.68, 0.81], [0.72, 0.66, 1]);
  // A native SVG transform keeps the pivot at the bristle tip in artboard units.
  const handle = useRef<SVGGElement>(null);
  const pose = useTransform(
    () => `translate(${x.get()} ${y.get()}) rotate(${rotate.get()}) scale(${size.get()})`,
  );
  useMotionValueEvent(pose, "change", (value) => handle.current?.setAttribute("transform", value));

  return (
    <motion.g style={{ opacity: setup, y: lift }}>
      <defs>
        <linearGradient id="easel-rail">
          <stop stopColor="#393933" />
          <stop offset=".14" stopColor="#bbb6a7" />
          <stop offset=".22" stopColor="#827d70" />
          <stop offset=".76" stopColor="#48453e" />
          <stop offset="1" stopColor="#201f1b" />
        </linearGradient>
        <linearGradient id="linen" x2=".7" y2="1">
          <stop stopColor="#fffef1" />
          <stop offset="1" stopColor="#d5ceb7" />
        </linearGradient>
        <linearGradient id="metal">
          <stop stopColor="#737575" />
          <stop offset=".22" stopColor="#fefefe" />
          <stop offset=".38" stopColor="#bbbdb9" />
          <stop offset=".6" stopColor="#525657" />
          <stop offset=".93" stopColor="#c0c3bf" />
          <stop offset="1" stopColor="#383a37" />
        </linearGradient>
        <linearGradient id="lacquer">
          <stop stopColor="#98b32a" />
          <stop offset=".24" stopColor="#edfca1" />
          <stop offset=".45" stopColor="#c6f135" />
          <stop offset="1" stopColor="#6b8b04" />
        </linearGradient>
        <pattern id="weave" width="3" height="3" patternUnits="userSpaceOnUse">
          <path d="M0 3V0H3" fill="none" stroke="#493d29" strokeOpacity=".16" />
        </pattern>
        <clipPath id="landscape">
          <motion.rect x="139" y="151" width={width} height="159" />
        </clipPath>
      </defs>

      <ellipse cx="250" cy="408" rx="140" ry="9" fill="#000" opacity=".42" />
      <g fill="url(#easel-rail)">
        <rect x="241" y="92" width="19" height="301" rx="4" />
        {[-1, 1].map((side) => (
          <rect
            key={side}
            x="241"
            y="113"
            width="19"
            height="327"
            rx="4"
            transform={`rotate(${side * 19} 250 113)`}
          />
        ))}
      </g>
      <path d="M121 133H380L386 139V332H127L121 326Z" fill="#999483" />
      <rect x="121" y="133" width="259" height="194" rx="2" fill="url(#linen)" />
      <g opacity=".38" stroke="#716c5c" strokeDasharray="3 4" fill="none">
        <rect x="139" y="151" width="224" height="159" />
        <circle cx="291" cy="202" r="36" />
        <path d="M139 247Q188 185 246 227T363 201" />
      </g>
      <motion.g style={{ opacity: sky }}>
        <rect x="139" y="151" width="224" height="159" fill="#f6e8bc" />
        <circle cx="291" cy="202" r="36" fill="#ff693b" />
      </motion.g>
      <g clipPath="url(#landscape)">
        <path d="M136 247 Q186 185 246 227 T367 201V316H136Z" fill="#9caf72" />
        <path d="M136 259 C205 286 217 205 275 235S342 248 369 231V316H136Z" fill="#335c48" />
        <path d="M136 235 C201 220 227 314 303 261 Q335 240 370 251V316H136Z" fill="#c6f135" />
        <path d="M136 265 Q166 247 213 276 T304 281 T370 258V316H136Z" fill="#18312b" />
        <path d="M136 300 Q172 266 243 292 T366 282V315H136Z" fill="#111b1b" />
      </g>
      <motion.path
        d="M168 186q7 -1 11 6q3 -9 11 -11 M195 173q5 0 8 4q2 -6 8 -7 M199 197q4 0 7 4q2 -6 7 -7"
        fill="none"
        stroke="#171b15"
        strokeWidth="2.6"
        strokeLinecap="round"
        style={{ pathLength: ink, opacity: ink }}
      />
      <rect x="121" y="133" width="259" height="194" fill="url(#weave)" />
      <rect x="219" y="121" width="63" height="18" rx="3" fill="#45443f" stroke="#89877d" />
      <circle cx="250" cy="130" r="5" fill="url(#metal)" />
      <rect x="108" y="327" width="290" height="14" rx="3" fill="#514f49" stroke="#858179" />
      <path d="M110 329H396" stroke="#c8c4b9" strokeWidth="3" />

      <motion.g style={{ opacity: brush }}>
        <g ref={handle} transform={pose.get()} data-brush="">
          <path d="M-10 -42 Q-16 -23 0 0 Q2 -9 8 -15 Q15 -24 10 -42Z" fill="#683a23" />
          <path d="M-10 -24 Q-8 -11 0 0 Q2 -9 8 -15 L12 -28 Q6 -19 -1 -28Z" fill="#344d24" />
          <path d="M-9 -19 Q-7 -10 0 0 Q3 -11 9 -16 Q2 -12 -2 -20Z" fill="var(--lime)" />
          <path d="M-8 -79Q-12 -144 -5 -209Q0 -221 5 -209Q12 -144 8 -79Z" fill="url(#lacquer)" />
          <path d="M-8 -81H8L11 -40H-11Z" fill="url(#metal)" />
          <path d="M-9 -75H9M-9 -70H9M-11 -44H11" stroke="#383831" strokeWidth="2" />
        </g>
      </motion.g>
    </motion.g>
  );
}
