import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, m, useMotionValue } from 'motion/react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { StationLogo, FlameIcon } from './Header.jsx';

const FINALE_PALETTE = [
  '#ef4444', // firefighter crimson
  '#f97316', // ember orange
  '#fbbf24', // champion gold
  '#d9f520', // hi-vis fire hose neon yellow-green
  '#38bdf8', // pressurized water spray cyan
  '#ffffff',
];

const BRONZE_BURST = ['#fb923c', '#d97706', '#d9f520', '#fef08a'];
const SILVER_BURST = ['#e2e8f0', '#94a3b8', '#38bdf8', '#d9f520'];
const GOLD_BURST = ['#fbbf24', '#fef08a', '#f97316', '#ef4444', '#d9f520', '#38bdf8'];

const HOSE_START_X = 64;
const HOSE_IDLE_X = 84;
const HOSE_FINAL_X = 890;
const HOSE_TRACK_Y = 68;
const HOSE_MAX_RADIUS = 30;

function getStationPositions(count) {
  if (count === 1) return [0.5];
  if (count === 2) return [0.28, 0.72];
  return [0.167, 0.5, 0.833];
}

/**
 * Pre-render glowing circular spark sprites to tiny offscreen canvases ONCE,
 * avoiding per-particle ctx.shadowBlur (which stalls mobile GPUs).
 */
function createSparkSprites(colors) {
  const sprites = new Map();
  const size = 24;
  const half = size / 2;
  for (const color of colors) {
    if (sprites.has(color)) continue;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (octx) {
      const grad = octx.createRadialGradient(half, half, 1, half, half, half);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
    }
    sprites.set(color, off);
  }
  return sprites;
}

/**
 * Illustrated coiled hi-vis neon fire hose emblem for the pre-reveal gate.
 */
function CoiledHoseIllustration() {
  return (
    <m.svg
      className="gate-hose-svg"
      viewBox="0 0 180 96"
      width="180"
      height="96"
      aria-hidden="true"
      animate={{ y: [0, -5, 0] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id="gate-hose-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ecfd60" />
          <stop offset="45%" stopColor="#c9ea17" />
          <stop offset="100%" stopColor="#85a60b" />
        </linearGradient>
        <linearGradient id="gate-storz" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5ede4" />
          <stop offset="45%" stopColor="#b9aa9a" />
          <stop offset="100%" stopColor="#6f6459" />
        </linearGradient>
        <pattern
          id="gate-weave"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(45,62,5,0.22)" strokeWidth="1.6" />
        </pattern>
      </defs>

      <ellipse cx="98" cy="84" rx="64" ry="8" fill="rgba(0,0,0,0.45)" />

      <ellipse cx="104" cy="54" rx="56" ry="26" fill="#7c9c08" stroke="#536b04" strokeWidth="1.5" />
      <ellipse cx="104" cy="46" rx="56" ry="24" fill="url(#gate-hose-body)" stroke="#6c8907" strokeWidth="1.5" />
      <ellipse cx="104" cy="46" rx="56" ry="24" fill="url(#gate-weave)" />

      <ellipse cx="104" cy="46" rx="46" ry="19" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="36" ry="14.5" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="26" ry="10.5" fill="none" stroke="rgba(68,90,4,0.48)" strokeWidth="2" />
      <ellipse cx="104" cy="46" rx="16" ry="6.5" fill="#465905" stroke="rgba(236,253,96,0.4)" strokeWidth="1.2" />

      <rect x="97" y="34" width="14" height="11" rx="2.5" fill="url(#gate-storz)" stroke="#4f463e" strokeWidth="1" />
      <rect x="94" y="37" width="4" height="4" rx="1" fill="#dcd1c5" />

      <path
        d="M 42 52 Q 86 58 134 62 L 134 76 Q 84 74 42 70 Z"
        fill="url(#gate-hose-body)"
        stroke="#6a8707"
        strokeWidth="1.4"
      />
      <path
        d="M 42 52 Q 86 58 134 62 L 134 76 Q 84 74 42 70 Z"
        fill="url(#gate-weave)"
      />

      <g transform="translate(22, 47)">
        <rect x="10" y="3" width="12" height="22" rx="3" fill="url(#gate-storz)" stroke="#4c433b" strokeWidth="1.2" />
        <rect x="2" y="1" width="10" height="26" rx="4" fill="url(#gate-storz)" stroke="#4c433b" strokeWidth="1.2" />
        <rect x="0" y="6" width="5" height="4" rx="1.2" fill="#efe6dc" />
        <rect x="0" y="18" width="5" height="4" rx="1.2" fill="#efe6dc" />
        <line x1="7" y1="3" x2="7" y2="25" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
      </g>
    </m.svg>
  );
}

/**
 * GPU-composited SVG firefighter hose track driven exclusively by MotionValues
 * so unrolling, spinning, and shrinking run at 60/120fps with ZERO React re-renders.
 */
const FireHoseTrack = React.memo(function FireHoseTrack({
  hoseX,
  stations,
  reachedCount,
  revealedCount,
  isFinale,
  reducedMotion,
}) {
  const coilGroupRef = useRef(null);
  const hoseBodyRef = useRef(null);
  const hoseWeaveRef = useRef(null);
  const hoseSheenRef = useRef(null);
  const hoseGlowRef = useRef(null);

  // Sync SVG geometry & coil transform directly from hoseX MotionValue (0 React re-renders, 100% browser-safe)
  useEffect(() => {
    const applyHoseX = (x) => {
      const clampedX = Math.max(HOSE_START_X, Math.min(HOSE_FINAL_X, x));
      const width = Math.max(0, clampedX - HOSE_START_X);
      const sheenWidth = Math.max(0, width - 8);
      const wStr = width.toFixed(1);
      const swStr = sheenWidth.toFixed(1);

      if (hoseBodyRef.current) hoseBodyRef.current.setAttribute('width', wStr);
      if (hoseWeaveRef.current) hoseWeaveRef.current.setAttribute('width', wStr);
      if (hoseSheenRef.current) hoseSheenRef.current.setAttribute('width', swStr);
      if (hoseGlowRef.current) hoseGlowRef.current.setAttribute('width', wStr);

      if (coilGroupRef.current) {
        const t = Math.max(0, Math.min(1, (clampedX - HOSE_IDLE_X) / (HOSE_FINAL_X - HOSE_IDLE_X)));
        const scale = 1 - t * 0.5;
        const rot = t * 1080;
        const y = HOSE_TRACK_Y + 11 - HOSE_MAX_RADIUS * scale;
        coilGroupRef.current.setAttribute(
          'transform',
          `translate(${clampedX.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`
        );
      }
    };

    applyHoseX(hoseX.get());
    return hoseX.on('change', applyHoseX);
  }, [hoseX, isFinale]);

  return (
    <div
      className={`hose-track-wrap ${isFinale ? 'hose-is-finale' : ''}`}
      aria-hidden="true"
    >
      <svg
        className="hose-track-svg"
        viewBox="0 0 1000 112"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="hose-neon-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f3ff7a" />
            <stop offset="32%" stopColor="#d4f31c" />
            <stop offset="72%" stopColor="#a9cb0e" />
            <stop offset="100%" stopColor="#6f8c06" />
          </linearGradient>

          <linearGradient id="storz-metal" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8f2ea" />
            <stop offset="40%" stopColor="#c4b6a6" />
            <stop offset="78%" stopColor="#7a6f64" />
            <stop offset="100%" stopColor="#b0a294" />
          </linearGradient>

          <linearGradient id="nozzle-red" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="50%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>

          <pattern
            id="hose-weave-pattern"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(42)"
          >
            <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(52,70,5,0.28)" strokeWidth="2.4" />
          </pattern>
        </defs>

        {/* Guide rail */}
        <line
          x1={HOSE_START_X}
          y1={HOSE_TRACK_Y}
          x2={HOSE_FINAL_X}
          y2={HOSE_TRACK_Y}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="10 12"
        />

        {/* Hydrant / left Storz inlet dock */}
        <g transform={`translate(${HOSE_START_X - 36}, ${HOSE_TRACK_Y - 20})`}>
          <rect x="0" y="5" width="22" height="30" rx="5" fill="url(#nozzle-red)" stroke="#fca5a5" strokeWidth="1.2" />
          <rect x="20" y="3" width="16" height="34" rx="3" fill="url(#storz-metal)" stroke="#4c433b" strokeWidth="1.4" />
          <rect x="24" y="0" width="8" height="4" rx="1.2" fill="#f3ebe2" />
          <rect x="24" y="36" width="8" height="4" rx="1.2" fill="#f3ebe2" />
        </g>

        {/* Unrolled neon yellow-green woven fire hose */}
        <g>
          {isFinale && (
            <rect
              ref={hoseGlowRef}
              x={HOSE_START_X}
              y={HOSE_TRACK_Y - 15}
              width="0"
              height="30"
              rx="9"
              fill="rgba(251, 191, 36, 0.22)"
            />
          )}
          <rect
            ref={hoseBodyRef}
            x={HOSE_START_X}
            y={HOSE_TRACK_Y - 11}
            width="0"
            height="22"
            rx="6"
            fill="url(#hose-neon-grad)"
            stroke="#5c7605"
            strokeWidth="1.5"
          />
          <rect
            ref={hoseWeaveRef}
            x={HOSE_START_X}
            y={HOSE_TRACK_Y - 11}
            width="0"
            height="22"
            rx="6"
            fill="url(#hose-weave-pattern)"
          />
          <rect
            ref={hoseSheenRef}
            x={HOSE_START_X + 4}
            y={HOSE_TRACK_Y - 8}
            width="0"
            height="4"
            rx="2"
            fill="rgba(255,255,255,0.34)"
          />
        </g>

        {/* Storz coupling milestone nodes aligned beneath each podium station */}
        {stations.map((stationXRatio, idx) => {
          const sx = 1000 * stationXRatio;
          const isReached = idx < reachedCount;
          const isUnlocked = idx < revealedCount;
          const isChampionStation = idx === stations.length - 1;
          const ringColor = isChampionStation
            ? '#fbbf24'
            : idx === stations.length - 2
              ? '#e2e8f0'
              : '#f97316';

          return (
            <g key={stationXRatio} transform={`translate(${sx}, ${HOSE_TRACK_Y})`}>
              <line
                x1="0"
                y1="-14"
                x2="0"
                y2="-50"
                stroke={isUnlocked ? ringColor : 'rgba(255,255,255,0.16)'}
                strokeWidth={isUnlocked ? '4' : '2'}
                strokeDasharray={isUnlocked ? undefined : '4 5'}
              />
              <rect
                x="-11"
                y="-15"
                width="22"
                height="30"
                rx="4"
                fill={isReached ? 'url(#storz-metal)' : '#2b303c'}
                stroke={isUnlocked ? ringColor : '#4f586b'}
                strokeWidth={isUnlocked ? '2.4' : '1.4'}
              />
              <rect
                x="-5"
                y="-19"
                width="10"
                height="4"
                rx="1.2"
                fill={isReached ? '#f3ebe2' : '#464e62'}
              />
              <rect
                x="-5"
                y="15"
                width="10"
                height="4"
                rx="1.2"
                fill={isReached ? '#f3ebe2' : '#464e62'}
              />
              <circle
                cx="0"
                cy="0"
                r={isUnlocked ? '5' : '3.5'}
                fill={isUnlocked ? ringColor : isReached ? '#d9f520' : '#475064'}
              />
            </g>
          );
        })}

        {/* Rolling hose coil (positioned directly at leading tip of hose) OR finale fire nozzle */}
        {!isFinale ? (
          <g
            ref={coilGroupRef}
            transform={`translate(${HOSE_IDLE_X} ${HOSE_TRACK_Y + 11 - HOSE_MAX_RADIUS})`}
          >
            <circle
              cx="0"
              cy="0"
              r={HOSE_MAX_RADIUS}
              fill="url(#hose-neon-grad)"
              stroke="#5c7605"
              strokeWidth="2"
            />
            <circle cx="0" cy="0" r={HOSE_MAX_RADIUS} fill="url(#hose-weave-pattern)" />
            <circle
              cx="0"
              cy="0"
              r={HOSE_MAX_RADIUS * 0.76}
              fill="none"
              stroke="rgba(62,82,4,0.55)"
              strokeWidth="2"
            />
            <circle
              cx="0"
              cy="0"
              r={HOSE_MAX_RADIUS * 0.54}
              fill="none"
              stroke="rgba(62,82,4,0.55)"
              strokeWidth="2"
            />
            <circle
              cx="0"
              cy="0"
              r={HOSE_MAX_RADIUS * 0.32}
              fill="#3d4d05"
              stroke="#ecfd60"
              strokeWidth="1.4"
            />
            <rect x="-3.5" y="-9" width="7" height="18" rx="2" fill="url(#storz-metal)" />
            <rect x="-9" y="-3.5" width="18" height="7" rx="2" fill="url(#storz-metal)" />
          </g>
        ) : (
          <g transform={`translate(${HOSE_FINAL_X - 4} ${HOSE_TRACK_Y})`}>
            <rect x="-4" y="-14" width="14" height="28" rx="3" fill="url(#storz-metal)" stroke="#4c433b" strokeWidth="1.4" />
            <path
              d="M 10 -12 L 38 -8 L 44 -12 L 44 12 L 38 8 L 10 12 Z"
              fill="url(#nozzle-red)"
              stroke="#fca5a5"
              strokeWidth="1.4"
            />
            <rect x="18" y="-18" width="6" height="10" rx="2" fill="#e2e8f0" />
            <m.path
              d="M 45 -5 L 70 -20 L 66 0 L 70 20 L 45 5 Z"
              fill="rgba(56, 189, 248, 0.55)"
              animate={reducedMotion ? undefined : { opacity: [0.42, 0.85, 0.42] }}
              transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        )}
      </svg>
    </div>
  );
});

/**
 * Full-screen winner announcement system powered by Motion (hardware-accelerated springs)
 * and a zero-shadowBlur sprite particle canvas for locked 60fps on phones & laptops.
 */
export function WinnerCelebration({
  mode, // 'gate' | 'ceremony' | null
  podiumEntries = [],
  wonViaTieBreaker = false,
  readOnly = false,
  reducedMotion = false,
  onStartReveal,
  onDismissGate,
  onClose,
}) {
  const canvasRef = useRef(null);
  const burstQueueRef = useRef([]);
  const ceremonyTimersRef = useRef([]);
  const activeAnimationsRef = useRef([]);
  const finaleActiveRef = useRef(false);
  const suspenseActiveRef = useRef(false);

  // Zero-re-render MotionValue for the rolling fire hose
  const hoseX = useMotionValue(HOSE_IDLE_X);

  const [replaySeed, setReplaySeed] = useState(0);
  const [phase, setPhase] = useState('intro'); // 'intro' | 'rolling' | 'revealed' | 'suspense' | 'finale'
  const [reachedCount, setReachedCount] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [statusText, setStatusText] = useState(STRINGS.celebration.stageIntro);

  const count = podiumEntries.length;
  const stations = useMemo(() => getStationPositions(count), [count]);
  const championEntry = count > 0 ? podiumEntries[count - 1] : null;
  const ceremonyKey = podiumEntries.map((e) => `${e.groupId}:${e.rank}`).join('|');
  const podiumEntriesRef = useRef(podiumEntries);
  podiumEntriesRef.current = podiumEntries;

  const triggerBurst = useCallback((xRatio, yRatio, colors, amount = 38) => {
    burstQueueRef.current.push({ xRatio, yRatio, colors, amount });
  }, []);

  const stopCeremonyDrivers = useCallback(() => {
    for (const id of ceremonyTimersRef.current) {
      window.clearTimeout(id);
    }
    ceremonyTimersRef.current = [];
    for (const ctrl of activeAnimationsRef.current) {
      ctrl.stop();
    }
    activeAnimationsRef.current = [];
  }, []);

  const skipToFinale = useCallback(() => {
    if (count === 0) return;
    stopCeremonyDrivers();
    hoseX.set(HOSE_FINAL_X);
    setPhase('finale');
    setReachedCount(count);
    setRevealedCount(count);
    setStatusText(STRINGS.celebration.eyebrow);
    if (!reducedMotion) {
      triggerBurst(0.5, 0.45, GOLD_BURST, 68);
    }
  }, [count, stopCeremonyDrivers, hoseX, reducedMotion, triggerBurst]);

  // Keyboard Escape handling
  useEffect(() => {
    if (!mode) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (mode === 'ceremony') {
        onClose();
      } else if (mode === 'gate' && !readOnly && onDismissGate) {
        onDismissGate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, readOnly, onClose, onDismissGate]);

  // Keep canvas mode refs synced
  useEffect(() => {
    finaleActiveRef.current = mode === 'ceremony' && phase === 'finale';
    suspenseActiveRef.current = mode === 'ceremony' && phase === 'suspense';
  }, [mode, phase]);

  // Choreographed Kahoot + Fire Hose Timeline (Motion spring drivers, minimal React renders)
  useEffect(() => {
    if (mode !== 'ceremony' || count === 0) return undefined;

    stopCeremonyDrivers();

    if (reducedMotion) {
      hoseX.set(HOSE_FINAL_X);
      setPhase('finale');
      setReachedCount(count);
      setRevealedCount(count);
      setStatusText(STRINGS.celebration.eyebrow);
      return undefined;
    }

    const schedule = (delayMs, fn) => {
      const id = window.setTimeout(fn, delayMs);
      ceremonyTimersRef.current.push(id);
    };

    const rollHoseTo = (targetX, durationSec = 0.82) => {
      const ctrl = animate(hoseX, targetX, {
        duration: durationSec,
        ease: [0.22, 1, 0.36, 1],
      });
      activeAnimationsRef.current.push(ctrl);
    };

    const entries = podiumEntriesRef.current;

    hoseX.set(HOSE_IDLE_X);
    setPhase('intro');
    setReachedCount(0);
    setRevealedCount(0);
    setStatusText(STRINGS.celebration.stageIntro);

    let cursor = 650;

    // Reveal each non-winner podium step (3rd, then 2nd)
    for (let idx = 0; idx < count - 1; idx += 1) {
      const entry = entries[idx];
      const stationPos = stations[idx];
      const burstColors = entry.slot === 3 ? BRONZE_BURST : SILVER_BURST;
      const stepIndex = idx + 1;

      schedule(cursor, () => {
        setPhase('rolling');
        setStatusText(STRINGS.celebration.stageUnrolling(entry.rank));
        rollHoseTo(stationPos * 1000, 0.82);
      });
      cursor += 860;

      schedule(cursor, () => {
        setPhase('revealed');
        setReachedCount(stepIndex);
        setRevealedCount(stepIndex);
        setStatusText(STRINGS.celebration.placeLabel(entry.rank));
        triggerBurst(stationPos, 0.62, burstColors, 36);
      });
      cursor += 1900;
    }

    // Roll hose to 1st place station -> dramatic suspense pause -> Champion Finale!
    const finalStation = stations[count - 1];
    schedule(cursor, () => {
      setPhase('rolling');
      setStatusText(STRINGS.celebration.stageUnrolling(1));
      rollHoseTo(finalStation * 1000, 0.86);
    });
    cursor += 900;

    // Short suspense pause before revealing 1st place
    const suspenseDurationMs = 1900;
    schedule(cursor, () => {
      setPhase('suspense');
      setReachedCount(count);
      setStatusText(STRINGS.celebration.stageSuspenseHint);
    });
    cursor += suspenseDurationMs;

    // GRAND FINALE!
    schedule(cursor, () => {
      hoseX.set(HOSE_FINAL_X);
      setPhase('finale');
      setReachedCount(count);
      setRevealedCount(count);
      setStatusText(STRINGS.celebration.eyebrow);
      triggerBurst(finalStation, 0.55, GOLD_BURST, 64);
      triggerBurst(0.5, 0.36, FINALE_PALETTE, 52);
    });

    return stopCeremonyDrivers;
  }, [mode, count, ceremonyKey, stations, reducedMotion, replaySeed, hoseX, triggerBurst, stopCeremonyDrivers]);

  // High-FPS Zero-ShadowBlur Sprite Canvas Engine
  useEffect(() => {
    if (!mode || reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const allColors = [...FINALE_PALETTE, ...BRONZE_BURST, ...SILVER_BURST, ...GOLD_BURST];
    const sprites = createSparkSprites(allColors);

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastTime = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      // Cap DPR on mobile for silky 60fps fill-rate
      const dpr = width < 768 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const isCompact = width < 768;
    const emberCount = isCompact ? 18 : 30;
    const embers = Array.from({ length: emberCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.65,
      vy: -(0.65 + Math.random() * 1.25),
      radius: 4.5 + Math.random() * 4.5,
      sprite: sprites.get(i % 4 === 0 ? '#d9f520' : i % 2 === 0 ? '#f97316' : '#fbbf24'),
      alpha: 0.4 + Math.random() * 0.5,
    }));

    const confettiCount = isCompact ? 38 : 64;
    const confetti = Array.from({ length: confettiCount }, (_, i) => ({
      x: Math.random() * width,
      y: -Math.random() * height,
      vx: (Math.random() - 0.5) * 2.1,
      vy: 2.1 + Math.random() * 2.6,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.14,
      color: FINALE_PALETTE[i % FINALE_PALETTE.length],
    }));

    const bursts = [];

    const render = (now) => {
      const dt = Math.min(2, (now - lastTime) / 16.667);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      while (burstQueueRef.current.length > 0) {
        const req = burstQueueRef.current.shift();
        const originX = width * req.xRatio;
        const originY = height * req.yRatio;
        const burstTotal = isCompact ? Math.round(req.amount * 0.7) : req.amount;
        for (let i = 0; i < burstTotal; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2.6 + Math.random() * 7.8;
          const color = req.colors[i % req.colors.length];
          bursts.push({
            x: originX,
            y: originY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.4,
            size: 5 + Math.random() * 6,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.2,
            life: 1,
            decay: 0.014 + Math.random() * 0.015,
            isRect: i % 3 === 0,
            color,
            sprite: sprites.get(color),
          });
        }
      }

      const speedBoost = suspenseActiveRef.current ? 2.2 : 1;

      // 1. Rising embers (fast sprite blit — zero shadowBlur!)
      for (let i = 0; i < embers.length; i += 1) {
        const e = embers[i];
        e.x += (e.vx + Math.sin(e.y * 0.016) * 0.3) * dt;
        e.y += e.vy * speedBoost * dt;
        if (e.y < -14) {
          e.y = height + 14;
          e.x = Math.random() * width;
        }
        if (e.x < -14) e.x = width + 14;
        if (e.x > width + 14) e.x = -14;

        ctx.globalAlpha = suspenseActiveRef.current ? Math.min(1, e.alpha + 0.25) : e.alpha;
        const d = e.radius * 2;
        ctx.drawImage(e.sprite, e.x - e.radius, e.y - e.radius, d, d);
      }
      ctx.globalAlpha = 1;

      // 2. Finale confetti shower
      if (finaleActiveRef.current) {
        for (let i = 0; i < confetti.length; i += 1) {
          const c = confetti[i];
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vRot * dt;
          if (c.y > height + 18) {
            c.y = -18;
            c.x = Math.random() * width;
          }
          if (c.x < -18) c.x = width + 18;
          if (c.x > width + 18) c.x = -18;

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
          ctx.restore();
        }
      }

      // 3. One-shot spark & confetti bursts
      for (let i = bursts.length - 1; i >= 0; i -= 1) {
        const b = bursts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 0.16 * dt;
        b.vx *= 0.985;
        b.rot += b.vRot * dt;
        b.life -= b.decay * dt;

        if (b.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = b.life;
        if (b.isRect) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.rot);
          ctx.fillStyle = b.color;
          ctx.fillRect(-b.size * 0.5, -b.size * 0.35, b.size, b.size * 0.7);
          ctx.restore();
        } else if (b.sprite) {
          const r = b.size * 1.15;
          ctx.drawImage(b.sprite, b.x - r, b.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, reducedMotion]);

  const isFinale = phase === 'finale';
  const isSuspense = phase === 'suspense';

  return (
    <AnimatePresence>
      {mode && (
        <m.div
          key="celebration-overlay"
          className={`celebration-overlay ${
            mode === 'gate' ? 'celebration-gate-mode' : 'celebration-ceremony-mode'
          } ${isSuspense ? 'celebration-suspense' : ''} ${isFinale ? 'celebration-finale' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-dialog-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
        >
          {/* Blur-free radial siren ambient beams */}
          {!reducedMotion && (
            <div className="siren-beams" aria-hidden="true">
              <m.div
                className="siren-beam siren-beam-blue"
                animate={{
                  opacity: isSuspense ? [0.12, 0.42, 0.12] : [0.08, 0.26, 0.08],
                  scale: [0.94, 1.04, 0.94],
                }}
                transition={{
                  duration: isSuspense ? 1.1 : 3.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
              <m.div
                className="siren-beam siren-beam-red"
                animate={{
                  opacity: isSuspense ? [0.42, 0.12, 0.42] : [0.26, 0.08, 0.26],
                  scale: [1.04, 0.94, 1.04],
                }}
                transition={{
                  duration: isSuspense ? 1.1 : 3.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            </div>
          )}

          {!reducedMotion && <canvas ref={canvasRef} className="celebration-canvas" />}

          {mode === 'gate' ? (
            <m.div
              key="gate-card"
              className="announcement-gate-card"
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            >
              <div className="celebration-logo-wrap">
                <StationLogo className="celebration-logo" decorative />
              </div>

              <CoiledHoseIllustration />

              <div className="celebration-eyebrow">{STRINGS.celebration.readyEyebrow}</div>
              <h2 id="celebration-dialog-title" className="gate-title">
                {readOnly
                  ? STRINGS.celebration.spectatorWaitingTitle
                  : STRINGS.celebration.readyTitle}
              </h2>
              <p className="gate-body">
                {readOnly
                  ? STRINGS.celebration.spectatorWaitingBody
                  : STRINGS.celebration.readyBody}
              </p>

              {!readOnly ? (
                <div className="gate-actions">
                  <m.button
                    type="button"
                    className="btn btn-accent gate-reveal-btn"
                    onClick={onStartReveal}
                    autoFocus
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    animate={reducedMotion ? undefined : { scale: [1, 1.028, 1] }}
                    transition={{
                      scale: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
                    }}
                  >
                    <FlameIcon className="gate-btn-flame" animated={!reducedMotion} />
                    <span>{STRINGS.celebration.revealButton}</span>
                  </m.button>
                  {onDismissGate && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm gate-back-btn"
                      onClick={onDismissGate}
                    >
                      {STRINGS.celebration.editResultsButton}
                    </button>
                  )}
                </div>
              ) : (
                <div className="gate-waiting-pill">
                  <span className="gate-beacon-dot" aria-hidden="true" />
                  <span>{STRINGS.celebration.ceremonyHeader}</span>
                </div>
              )}
            </m.div>
          ) : (
            <m.div
              key="ceremony-stage"
              className="ceremony-stage"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            >
              {/* Top bar */}
              <div className="ceremony-topbar">
                <div className="ceremony-brand">
                  <div className="ceremony-mini-emblem">
                    <StationLogo className="ceremony-mini-logo" decorative />
                  </div>
                  <div>
                    <div className="ceremony-eyebrow">{STRINGS.app.subtitle}</div>
                    <h2 id="celebration-dialog-title" className="ceremony-title">
                      {STRINGS.celebration.ceremonyHeader}
                    </h2>
                  </div>
                </div>

                {!isFinale && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm ceremony-skip-btn"
                    onClick={skipToFinale}
                  >
                    {STRINGS.celebration.skipButton} →
                  </button>
                )}
              </div>

              {/* Dynamic Stage Banner / Finale Winner Spotlight */}
              {!isFinale ? (
                <div
                  className={`ceremony-status-banner ${isSuspense ? 'is-suspense' : ''}`}
                  aria-live="polite"
                >
                  <span className="ceremony-status-text">{statusText}</span>
                </div>
              ) : (
                championEntry && (
                  <m.div
                    className="finale-hero"
                    aria-live="polite"
                    initial={{ opacity: 0, scale: 0.84, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  >
                    <div className="finale-hero-badge">
                      <FlameIcon animated={!reducedMotion} />
                      <span>{STRINGS.celebration.eyebrow}</span>
                      <FlameIcon animated={!reducedMotion} />
                    </div>
                    <h3 className="celebration-winner-name">{championEntry.name}</h3>
                    {(championEntry.points !== null && championEntry.points !== undefined) ? (
                      <p className="finale-hero-points">
                        {formatCount(championEntry.points, PLURALS.point)}
                        {wonViaTieBreaker && (
                          <span className="finale-tb-note">
                            {' '}· {STRINGS.celebration.tieBreakerNote}
                          </span>
                        )}
                      </p>
                    ) : championEntry.subtitle ? (
                      <p className="finale-hero-points">{championEntry.subtitle}</p>
                    ) : null}
                    {championEntry.members.length > 0 && (
                      <div className="celebration-members">
                        {championEntry.members.map((member, idx) => (
                          <m.span
                            key={member.id}
                            className="celebration-member-chip"
                            initial={{ opacity: 0, y: 12, scale: 0.88 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                              type: 'spring',
                              stiffness: 320,
                              damping: 22,
                              delay: reducedMotion ? 0 : 0.14 + idx * 0.065,
                            }}
                          >
                            {member.name}
                          </m.span>
                        ))}
                      </div>
                    )}
                  </m.div>
                )
              )}

              {/* Kahoot-Style Ascending Podium Pillars (Spring Physics!) */}
              <div className={`podium-arena podium-count-${count}`}>
                {podiumEntries.map((entry, idx) => {
                  const isRevealed = idx < revealedCount;
                  const isChampion = idx === count - 1;
                  const showSuspenseMystery = isChampion && isSuspense && !isRevealed;
                  const tierClass =
                    entry.slot === 1
                      ? 'podium-tier-gold'
                      : entry.slot === 2
                        ? 'podium-tier-silver'
                        : 'podium-tier-bronze';

                  return (
                    <div
                      key={entry.groupId}
                      className={`podium-column ${tierClass} ${
                        isRevealed ? 'is-revealed' : ''
                      } ${showSuspenseMystery ? 'is-suspense-mystery' : ''}`}
                    >
                      {isRevealed ? (
                        <m.div
                          key="revealed-card"
                          className="podium-team-card"
                          initial={{ opacity: 0, y: 14, scale: 0.94 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                        >
                          {isChampion && (
                            <div className="podium-crown" aria-hidden="true">
                              <FlameIcon animated={!reducedMotion} />
                            </div>
                          )}
                          <div className="podium-team-name">{entry.name}</div>
                          {(entry.points !== null && entry.points !== undefined) ? (
                            <div className="podium-team-points">
                              {formatCount(entry.points, PLURALS.point)}
                            </div>
                          ) : entry.subtitle ? (
                            <div className="podium-team-points">{entry.subtitle}</div>
                          ) : null}
                          {entry.members.length > 0 && (
                            <div className="podium-team-members">
                              {entry.members.map((mItem) => mItem.name).join(', ')}
                            </div>
                          )}
                        </m.div>
                      ) : showSuspenseMystery ? (
                        <m.div
                          key="mystery-card"
                          className="podium-team-card"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{
                            opacity: 1,
                            scale: reducedMotion ? 1 : [1, 1.04, 1],
                          }}
                          transition={{
                            opacity: { duration: 0.25 },
                            scale: { duration: 0.78, repeat: Infinity, ease: 'easeInOut' },
                          }}
                        >
                          <div className="podium-mystery-box">
                            <span className="podium-mystery-q">?</span>
                            <span className="podium-mystery-label">
                              {STRINGS.celebration.stageSuspenseTitle}
                            </span>
                          </div>
                        </m.div>
                      ) : (
                        <div className="podium-team-card podium-team-card-placeholder" aria-hidden="true" />
                      )}

                      <div className="podium-pillar-slot">
                        <m.div
                          className="podium-pillar"
                          initial={false}
                          animate={
                            isRevealed
                              ? { y: '0%', opacity: 1 }
                              : { y: '100%', opacity: 0 }
                          }
                          transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <span
                            className="podium-rank-label"
                            aria-label={STRINGS.celebration.placeLabel(entry.rank)}
                          >
                            {entry.rank}
                          </span>
                        </m.div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Zero-re-render GPU Fire Hose Track */}
              <FireHoseTrack
                hoseX={hoseX}
                stations={stations}
                reachedCount={reachedCount}
                revealedCount={revealedCount}
                isFinale={isFinale}
                reducedMotion={reducedMotion}
              />

              {/* Finale Controls */}
              {isFinale && (
                <m.div
                  className="ceremony-finale-actions"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24, delay: 0.15 }}
                >
                  <button
                    type="button"
                    className="btn btn-accent btn-lg"
                    onClick={onClose}
                    autoFocus
                  >
                    {STRINGS.celebration.showLeaderboardButton}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setReplaySeed((s) => s + 1)}
                  >
                    {STRINGS.celebration.replayButton}
                  </button>
                </m.div>
              )}
            </m.div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
}
