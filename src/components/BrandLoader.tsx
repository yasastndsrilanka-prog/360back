import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface BrandLoaderProps {
  variant?: 'splash' | 'route';
}

const PETAL_COUNT = 8;

function createPetalPath(index: number, total = PETAL_COUNT): string {
  const center = 54;
  const innerR = 16.5;
  const outerR = 38;
  const stepAngle = (Math.PI * 2) / total;
  const baseAngle = index * stepAngle;
  const halfInner = 0.175;
  const halfOuter = 0.23;

  const p1x = center + innerR * Math.cos(baseAngle - halfInner);
  const p1y = center + innerR * Math.sin(baseAngle - halfInner);
  const p2x = center + outerR * Math.cos(baseAngle - halfOuter);
  const p2y = center + outerR * Math.sin(baseAngle - halfOuter);
  const p3x = center + outerR * Math.cos(baseAngle + halfOuter);
  const p3y = center + outerR * Math.sin(baseAngle + halfOuter);
  const p4x = center + innerR * Math.cos(baseAngle + halfInner);
  const p4y = center + innerR * Math.sin(baseAngle + halfInner);

  return `M ${p1x.toFixed(2)} ${p1y.toFixed(2)} L ${p2x.toFixed(2)} ${p2y.toFixed(
    2
  )} A ${outerR} ${outerR} 0 0 1 ${p3x.toFixed(2)} ${p3y.toFixed(2)} L ${p4x.toFixed(
    2
  )} ${p4y.toFixed(2)} A ${innerR} ${innerR} 0 0 0 ${p1x.toFixed(2)} ${p1y.toFixed(2)} Z`;
}

const PETAL_PATHS = Array.from({ length: PETAL_COUNT }, (_, i) => createPetalPath(i));

/**
 * Pure-coded kinetic vector loader modeled after the 360 Management mark:
 * - 8-tooth precision crimson wheel rotating cleanly with harmonic blade shimmer
 * - Fixed upper-right red compass badge featuring a creative radar beacon pulse
 *   and forward directional thrust animation (no circular orbiting).
 */
export const BrandApertureMark: React.FC<{ size?: number; className?: string }> = ({
  size,
  className = 'w-[66px] h-[66px] sm:w-[90px] sm:h-[90px] md:w-[104px] md:h-[104px]',
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className={`relative flex items-center justify-center select-none ${size ? '' : className}`}
      style={size ? { width: size, height: size } : undefined}
      aria-label="Loading 360 Management"
      role="status"
    >
      {/* Subtle Crimson Ambient Halo */}
      <motion.span
        aria-hidden="true"
        animate={
          prefersReduced
            ? undefined
            : { scale: [0.92, 1.08, 0.92], opacity: [0.24, 0.48, 0.24] }
        }
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 46% 52%, rgba(229,27,50,0.4) 0%, rgba(229,27,50,0.08) 54%, transparent 74%)',
        }}
      />

      <svg viewBox="0 0 120 120" className="relative z-10 w-full h-full overflow-visible">
        {/* Precision Dashed Outer Guide Arc around the 8-tooth wheel */}
        <circle
          cx="54"
          cy="64"
          r="43.5"
          fill="none"
          stroke="rgba(229,27,50,0.18)"
          strokeWidth="1.1"
          strokeDasharray="3 5"
        />

        {/* Rotating 8-Tooth Crimson Gear/Sun Wheel */}
        <g transform="translate(0, 10)">
          <motion.g
            animate={prefersReduced ? undefined : { rotate: [0, 360] }}
            transition={{ duration: 7.2, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '54px 54px' }}
          >
            {PETAL_PATHS.map((d, idx) => (
              <motion.path
                key={idx}
                d={d}
                fill="#e51b32"
                animate={
                  prefersReduced
                    ? undefined
                    : {
                        opacity: [0.58, 1, 0.58],
                        scale: [0.97, 1.03, 0.97],
                      }
                }
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  delay: idx * 0.14,
                  ease: 'easeInOut',
                }}
                style={{ transformOrigin: '54px 54px' }}
              />
            ))}
          </motion.g>

          {/* Inner Core Accent Ring */}
          <motion.circle
            cx="54"
            cy="54"
            r="13.5"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
            animate={prefersReduced ? undefined : { scale: [0.95, 1.04, 0.95] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '54px 54px' }}
          />
        </g>

        {/* Creative Upper-Right Directional Arrow Emblem (Positioned statically like 360 logo, NO circular orbiting) */}
        <g transform="translate(93, 25)">
          {/* Radiating Sonic Beacon Pulse Waves */}
          {!prefersReduced && (
            <>
              <motion.circle
                cx="0"
                cy="0"
                r="10.5"
                fill="none"
                stroke="#e51b32"
                strokeWidth="1.4"
                animate={{ scale: [0.9, 2.05], opacity: [0.7, 0] }}
                transition={{ duration: 1.65, repeat: Infinity, ease: 'easeOut' }}
                style={{ transformOrigin: '0px 0px' }}
              />
              <motion.circle
                cx="0"
                cy="0"
                r="10.5"
                fill="none"
                stroke="#ff5c6f"
                strokeWidth="1"
                animate={{ scale: [0.9, 1.85], opacity: [0.55, 0] }}
                transition={{ duration: 1.65, delay: 0.55, repeat: Infinity, ease: 'easeOut' }}
                style={{ transformOrigin: '0px 0px' }}
              />
            </>
          )}

          {/* Subtle Breathing Red Disc */}
          <motion.circle
            cx="0"
            cy="0"
            r="10.5"
            fill="#e51b32"
            animate={prefersReduced ? undefined : { scale: [1, 1.07, 1] }}
            transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '0px 0px' }}
          />

          {/* White Directional Pointer Performing a Crisp Forward Boundary-Thrust Glide */}
          <motion.g
            animate={
              prefersReduced
                ? undefined
                : {
                    x: [-0.8, 1.9, -0.8],
                    y: [0.8, -1.9, 0.8],
                    scale: [0.96, 1.08, 0.96],
                  }
            }
            transition={{ duration: 1.65, repeat: Infinity, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '0px 0px' }}
          >
            <path
              d="M -4.8 -1.2 L 5.0 -4.8 L 1.2 5.0 L -0.4 0.6 Z"
              fill="#FFFFFF"
            />
          </motion.g>
        </g>
      </svg>
    </div>
  );
};

export const BrandLoader: React.FC<BrandLoaderProps> = ({ variant = 'route' }) => {
  if (variant === 'splash') {
    return (
      <div
        className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-6 select-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, #30050b 0%, #120306 45%, #080808 100%)',
        }}
      >
        <BrandApertureMark className="w-[64px] h-[64px] sm:w-[90px] sm:h-[90px] md:w-[108px] md:h-[108px]" />
      </div>
    );
  }

  return (
    <div className="min-h-[55vh] sm:min-h-[65vh] bg-[#080808] flex items-center justify-center px-6">
      <BrandApertureMark className="w-[54px] h-[54px] sm:w-[74px] sm:h-[74px] md:w-[86px] md:h-[86px]" />
    </div>
  );
};
