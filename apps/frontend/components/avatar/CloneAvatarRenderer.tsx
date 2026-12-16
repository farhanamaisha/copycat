"use client";

import { useId } from "react";
import type { CloneAvatarConfig } from "@/types/clone-avatar";

export const DEFAULT_AVATAR: CloneAvatarConfig = {
  avatarId: "smart-cat",
  baseColor: "#94a3b8",
  accentColor: "#22d3ee",
  eyeColor: "#38bdf8",
  eyeStyle: "normal",
  earStyle: "pointed",
  accessory: "glasses",
  expression: "curious",
  backgroundStyle: "glow",
  pattern: "dots",
  clothing: "hoodie",
  visualStyle: "modern-illustration",
};

export function normalizeCloneAvatarConfig(value: unknown): CloneAvatarConfig {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return DEFAULT_AVATAR;
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return DEFAULT_AVATAR;
  }

  const config = parsed as Partial<CloneAvatarConfig>;
  return {
    ...DEFAULT_AVATAR,
    ...config,
    avatarId:
      typeof config.avatarId === "string" ? config.avatarId : "smart-cat",
  };
}

export function CloneAvatarSVG({
  config,
  size = 200,
  className,
}: {
  config: CloneAvatarConfig;
  size?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.35;
  const eyeOffset = radius * 0.28;
  const eyeRadius = radius * (config.visualStyle === "anime" ? 0.13 : 0.1);
  const faceClipId = `clone-face-${id}`;
  const backgroundId = `clone-background-${id}`;

  function renderEye(x: number) {
    const eyeY = cy - radius * 0.1;
    if (config.eyeStyle === "star") {
      return (
        <text
          key={x}
          x={x}
          y={eyeY + eyeRadius}
          textAnchor="middle"
          fontSize={eyeRadius * 2}
          fill={config.eyeColor}
        >
          ★
        </text>
      );
    }
    if (config.eyeStyle === "heart") {
      return (
        <text
          key={x}
          x={x}
          y={eyeY + eyeRadius}
          textAnchor="middle"
          fontSize={eyeRadius * 2}
          fill={config.eyeColor}
        >
          ♥
        </text>
      );
    }
    if (config.eyeStyle === "sleepy" || config.expression === "sleepy") {
      return (
        <path
          key={x}
          d={`M${x - eyeRadius},${eyeY} Q${x},${eyeY - eyeRadius * 1.5} ${x + eyeRadius},${eyeY}`}
          fill="none"
          stroke={config.eyeColor}
          strokeWidth={radius * 0.05}
          strokeLinecap="round"
        />
      );
    }
    if (config.eyeStyle === "wink" && x > cx) {
      return (
        <path
          key={x}
          d={`M${x - eyeRadius},${eyeY} Q${x},${eyeY - eyeRadius * 1.5} ${x + eyeRadius},${eyeY}`}
          fill="none"
          stroke={config.eyeColor}
          strokeWidth={radius * 0.05}
          strokeLinecap="round"
        />
      );
    }
    return (
      <g key={x}>
        <circle
          cx={x}
          cy={eyeY}
          r={eyeRadius}
          fill="rgba(255,255,255,0.95)"
        />
        {config.eyeStyle !== "serious" && (
          <>
            <circle
              cx={x + eyeRadius * 0.2}
              cy={eyeY + eyeRadius * 0.1}
              r={eyeRadius * 0.55}
              fill={config.eyeColor}
            />
            <circle
              cx={x + eyeRadius * 0.05}
              cy={eyeY - eyeRadius * 0.15}
              r={eyeRadius * 0.2}
              fill="rgba(255,255,255,0.85)"
            />
          </>
        )}
      </g>
    );
  }

  function renderEars() {
    const earY = cy - radius * 0.7;
    if (config.earStyle === "rounded") {
      return (
        <>
          {[-1, 1].map((side) => (
            <g key={side}>
              <ellipse
                cx={cx + side * radius * 0.53}
                cy={earY}
                rx={radius * 0.2}
                ry={radius * 0.25}
                fill={config.baseColor}
              />
              <ellipse
                cx={cx + side * radius * 0.53}
                cy={earY}
                rx={radius * 0.11}
                ry={radius * 0.14}
                fill={config.accentColor}
                opacity={0.65}
              />
            </g>
          ))}
        </>
      );
    }
    if (config.earStyle === "folded") {
      return (
        <>
          <path
            d={`M${cx - radius * 0.7},${earY + radius * 0.2} Q${cx - radius * 0.55},${earY - radius * 0.3} ${cx - radius * 0.3},${earY + radius * 0.1}`}
            fill={config.baseColor}
          />
          <path
            d={`M${cx + radius * 0.3},${earY + radius * 0.1} Q${cx + radius * 0.55},${earY - radius * 0.3} ${cx + radius * 0.7},${earY + radius * 0.2}`}
            fill={config.baseColor}
          />
        </>
      );
    }
    if (config.earStyle === "fluffy") {
      return (
        <>
          {[-1, 1].map((side) => (
            <g key={side} fill={config.baseColor}>
              <circle cx={cx + side * radius * 0.5} cy={earY} r={radius * 0.22} />
              <circle
                cx={cx + side * radius * 0.42}
                cy={earY - radius * 0.12}
                r={radius * 0.15}
              />
              <circle
                cx={cx + side * radius * 0.6}
                cy={earY - radius * 0.08}
                r={radius * 0.14}
              />
            </g>
          ))}
        </>
      );
    }
    return (
      <>
        <path
          d={`M${cx - radius * 0.7},${earY + radius * 0.15} L${cx - radius * 0.42},${earY - radius * 0.5} L${cx - radius * 0.25},${earY + radius * 0.1} Z`}
          fill={config.baseColor}
        />
        <path
          d={`M${cx + radius * 0.25},${earY + radius * 0.1} L${cx + radius * 0.42},${earY - radius * 0.5} L${cx + radius * 0.7},${earY + radius * 0.15} Z`}
          fill={config.baseColor}
        />
        <path
          d={`M${cx - radius * 0.58},${earY + radius * 0.05} L${cx - radius * 0.42},${earY - radius * 0.25} L${cx - radius * 0.32},${earY + radius * 0.05} Z`}
          fill={config.accentColor}
          opacity={0.7}
        />
        <path
          d={`M${cx + radius * 0.32},${earY + radius * 0.05} L${cx + radius * 0.42},${earY - radius * 0.25} L${cx + radius * 0.58},${earY + radius * 0.05} Z`}
          fill={config.accentColor}
          opacity={0.7}
        />
      </>
    );
  }

  function renderClothing() {
    if (config.clothing === "none") return null;
    const fill = config.clothing === "royal" ? "#fbbf24" : config.accentColor;
    return (
      <g clipPath={`url(#${faceClipId})`}>
        <path
          d={`M${cx - radius * 0.82},${cy + radius * 0.78} Q${cx - radius * 0.72},${cy + radius * 0.53} ${cx - radius * 0.36},${cy + radius * 0.54} L${cx + radius * 0.36},${cy + radius * 0.54} Q${cx + radius * 0.72},${cy + radius * 0.53} ${cx + radius * 0.82},${cy + radius * 0.78} L${cx + radius * 0.9},${cy + radius * 1.2} L${cx - radius * 0.9},${cy + radius * 1.2} Z`}
          fill={fill}
          opacity={config.clothing === "sweater" ? 0.82 : 0.94}
        />
        {["hoodie", "gaming"].includes(config.clothing) && (
          <path
            d={`M${cx - radius * 0.3},${cy + radius * 0.57} Q${cx},${cy + radius * 0.78} ${cx + radius * 0.3},${cy + radius * 0.57}`}
            fill="none"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth={radius * 0.04}
          />
        )}
        {config.clothing === "jacket" && (
          <path
            d={`M${cx - radius * 0.2},${cy + radius * 0.55} L${cx},${cy + radius * 0.82} L${cx + radius * 0.2},${cy + radius * 0.55}`}
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth={radius * 0.035}
          />
        )}
        {config.clothing === "sweater" && (
          <path
            d={`M${cx - radius * 0.65},${cy + radius * 0.75} L${cx + radius * 0.65},${cy + radius * 0.75}`}
            stroke="rgba(255,255,255,0.4)"
            strokeWidth={radius * 0.035}
            strokeDasharray={`${radius * 0.1} ${radius * 0.08}`}
          />
        )}
        {config.clothing === "space" && (
          <circle
            cx={cx}
            cy={cy + radius * 0.7}
            r={radius * 0.12}
            fill="none"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth={radius * 0.035}
          />
        )}
        {["royal", "ninja"].includes(config.clothing) && (
          <path
            d={`M${cx - radius * 0.45},${cy + radius * 0.68} L${cx + radius * 0.45},${cy + radius * 0.68}`}
            stroke="rgba(255,255,255,0.7)"
            strokeWidth={radius * 0.04}
          />
        )}
      </g>
    );
  }

  function renderAccessory() {
    const top = cy - radius * 0.9;
    switch (config.accessory) {
      case "glasses":
        return (
          <g fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth={radius * 0.04}>
            <circle cx={cx - radius * 0.28} cy={cy - radius * 0.1} r={radius * 0.16} />
            <circle cx={cx + radius * 0.28} cy={cy - radius * 0.1} r={radius * 0.16} />
            <path d={`M${cx - radius * 0.12},${cy - radius * 0.1} L${cx + radius * 0.12},${cy - radius * 0.1}`} />
          </g>
        );
      case "sunglasses":
        return (
          <g fill="rgba(15,23,42,0.85)">
            <rect x={cx - radius * 0.48} y={cy - radius * 0.22} width={radius * 0.36} height={radius * 0.22} rx={radius * 0.06} />
            <rect x={cx + radius * 0.12} y={cy - radius * 0.22} width={radius * 0.36} height={radius * 0.22} rx={radius * 0.06} />
          </g>
        );
      case "headphones":
        return (
          <g fill="none" stroke={config.accentColor} strokeWidth={radius * 0.07}>
            <path d={`M${cx - radius * 0.55},${cy - radius * 0.3} Q${cx - radius * 0.55},${cy - radius * 0.9} ${cx},${cy - radius * 0.9} Q${cx + radius * 0.55},${cy - radius * 0.9} ${cx + radius * 0.55},${cy - radius * 0.3}`} />
            <rect x={cx - radius * 0.65} y={cy - radius * 0.38} width={radius * 0.2} height={radius * 0.22} rx={radius * 0.05} fill={config.accentColor} />
            <rect x={cx + radius * 0.45} y={cy - radius * 0.38} width={radius * 0.2} height={radius * 0.22} rx={radius * 0.05} fill={config.accentColor} />
          </g>
        );
      case "crown":
        return (
          <path
            d={`M${cx - radius * 0.4},${top + radius * 0.15} L${cx - radius * 0.4},${top - radius * 0.1} L${cx - radius * 0.15},${top + radius * 0.05} L${cx},${top - radius * 0.2} L${cx + radius * 0.15},${top + radius * 0.05} L${cx + radius * 0.4},${top - radius * 0.1} L${cx + radius * 0.4},${top + radius * 0.15} Z`}
            fill="#fbbf24"
            stroke="#f59e0b"
          />
        );
      case "hat":
      case "beret":
        return (
          <g fill={config.accentColor}>
            <ellipse cx={cx} cy={top + radius * 0.12} rx={radius * 0.44} ry={radius * 0.16} />
            {config.accessory === "hat" ? (
              <rect x={cx - radius * 0.27} y={top - radius * 0.35} width={radius * 0.54} height={radius * 0.43} rx={radius * 0.05} />
            ) : (
              <circle cx={cx + radius * 0.2} cy={top - radius * 0.02} r={radius * 0.1} />
            )}
          </g>
        );
      case "bow":
        return (
          <g fill={config.accentColor}>
            <path d={`M${cx - radius * 0.3},${top + radius * 0.1} C${cx - radius * 0.4},${top - radius * 0.2} ${cx - radius * 0.1},${top - radius * 0.05} ${cx},${top + radius * 0.05} C${cx + radius * 0.1},${top - radius * 0.05} ${cx + radius * 0.4},${top - radius * 0.2} ${cx + radius * 0.3},${top + radius * 0.1} Q${cx + radius * 0.1},${top + radius * 0.2} ${cx},${top + radius * 0.05} Q${cx - radius * 0.1},${top + radius * 0.2} ${cx - radius * 0.3},${top + radius * 0.1} Z`} />
          </g>
        );
      case "halo":
        return (
          <ellipse cx={cx} cy={top} rx={radius * 0.38} ry={radius * 0.1} fill="none" stroke="#fbbf24" strokeWidth={radius * 0.06} />
        );
      case "flower":
        return (
          <g transform={`translate(${cx + radius * 0.35} ${top + radius * 0.2})`}>
            {[0, 1, 2, 3, 4].map((petal) => (
              <ellipse
                key={petal}
                cy={-radius * 0.1}
                rx={radius * 0.08}
                ry={radius * 0.16}
                fill={config.accentColor}
                transform={`rotate(${petal * 72})`}
              />
            ))}
            <circle r={radius * 0.07} fill="#fbbf24" />
          </g>
        );
      case "ninja-mask":
        return (
          <path
            d={`M${cx - radius * 0.65},${cy + radius * 0.25} Q${cx},${cy + radius * 0.12} ${cx + radius * 0.65},${cy + radius * 0.25} L${cx + radius * 0.55},${cy + radius * 0.55} Q${cx},${cy + radius * 0.7} ${cx - radius * 0.55},${cy + radius * 0.55} Z`}
            fill={config.accentColor}
          />
        );
      case "space-helmet":
        return (
          <circle
            cx={cx}
            cy={cy}
            r={radius * 1.12}
            fill="rgba(79,159,255,0.08)"
            stroke={config.accentColor}
            strokeWidth={radius * 0.06}
          />
        );
      case "scarf":
        return (
          <path
            d={`M${cx - radius * 0.62},${cy + radius * 0.57} Q${cx},${cy + radius * 0.72} ${cx + radius * 0.62},${cy + radius * 0.57} L${cx + radius * 0.52},${cy + radius * 0.74} Q${cx},${cy + radius * 0.9} ${cx - radius * 0.52},${cy + radius * 0.74} Z`}
            fill={config.accentColor}
          />
        );
      case "necklace":
        return (
          <g>
            <path
              d={`M${cx - radius * 0.55},${cy + radius * 0.52} Q${cx},${cy + radius * 0.85} ${cx + radius * 0.55},${cy + radius * 0.52}`}
              fill="none"
              stroke={config.accentColor}
              strokeWidth={radius * 0.055}
            />
            <circle cx={cx} cy={cy + radius * 0.77} r={radius * 0.07} fill={config.accentColor} />
          </g>
        );
      case "tie":
        return (
          <path
            d={`M${cx - radius * 0.12},${cy + radius * 0.53} L${cx + radius * 0.12},${cy + radius * 0.53} L${cx + radius * 0.2},${cy + radius * 0.84} L${cx},${cy + radius * 0.96} L${cx - radius * 0.2},${cy + radius * 0.84} Z`}
            fill={config.accentColor}
          />
        );
      default:
        return null;
    }
  }

  const mouthY = cy + radius * 0.22;
  const mouthWidth = radius * 0.3;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Clone avatar: ${config.avatarId}`}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={backgroundId} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor={config.baseColor} />
          <stop
            offset="100%"
            stopColor={
              config.backgroundStyle === "dark"
                ? "#0a0a16"
                : config.accentColor
            }
          />
        </radialGradient>
        <clipPath id={faceClipId}>
          <circle cx={cx} cy={cy} r={radius} />
        </clipPath>
      </defs>
      <circle
        cx={cx}
        cy={cy}
        r={cx * 0.95}
        fill={
          config.backgroundStyle === "solid"
            ? config.baseColor
            : config.backgroundStyle === "dark"
              ? "#0d0d1a"
              : `url(#${backgroundId})`
        }
      />
      {config.backgroundStyle === "glow" && (
        <circle cx={cx} cy={cy} r={cx * 0.82} fill={config.baseColor} opacity={0.2} />
      )}
      {config.visualStyle === "cyber" && (
        <circle
          cx={cx}
          cy={cy}
          r={cx * 0.91}
          fill="none"
          stroke={config.accentColor}
          strokeWidth={size * 0.018}
          opacity={0.8}
        />
      )}
      {renderEars()}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill={`url(#${backgroundId})`}
        stroke={config.visualStyle === "anime" ? "#ffffff" : config.accentColor}
        strokeWidth={config.visualStyle === "anime" ? size * 0.012 : size * 0.006}
      />
      {config.pattern === "dots" && (
        <g clipPath={`url(#${faceClipId})`} opacity={0.18} fill="white">
          {[-1, 0, 1].flatMap((row) =>
            [-1, 0, 1].map((column) => (
              <circle
                key={`${row}-${column}`}
                cx={cx + column * radius * 0.45}
                cy={cy + row * radius * 0.45}
                r={radius * 0.035}
              />
            )),
          )}
        </g>
      )}
      {config.pattern === "stars" && (
        <g clipPath={`url(#${faceClipId})`} opacity={0.24} fill="white">
          {[-1, 1].map((side) => (
            <text
              key={side}
              x={cx + side * radius * 0.58}
              y={cy + radius * 0.5}
              fontSize={radius * 0.14}
            >
              ✦
            </text>
          ))}
        </g>
      )}
      {config.pattern === "waves" && (
        <path
          d={`M${cx - radius},${cy + radius * 0.45} Q${cx - radius * 0.5},${cy + radius * 0.32} ${cx},${cy + radius * 0.45} T${cx + radius},${cy + radius * 0.45}`}
          clipPath={`url(#${faceClipId})`}
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth={radius * 0.035}
        />
      )}
      <ellipse cx={cx - radius * 0.5} cy={cy + radius * 0.2} rx={radius * 0.18} ry={radius * 0.1} fill={config.accentColor} opacity={0.35} />
      <ellipse cx={cx + radius * 0.5} cy={cy + radius * 0.2} rx={radius * 0.18} ry={radius * 0.1} fill={config.accentColor} opacity={0.35} />
      {renderClothing()}
      {[-1, 1].map((side) => (
        <g key={side} stroke="rgba(255,255,255,0.45)" strokeWidth={radius * 0.018} strokeLinecap="round">
          {[-1, 0, 1].map((line) => (
            <line
              key={line}
              x1={cx + side * radius * 0.08}
              y1={cy + radius * (0.05 + line * 0.06)}
              x2={cx + side * radius * 0.78}
              y2={cy + radius * (0.02 + line * 0.13)}
            />
          ))}
        </g>
      ))}
      {renderEye(cx - eyeOffset)}
      {renderEye(cx + eyeOffset)}
      <path
        d={`M${cx - radius * 0.06},${cy + radius * 0.06} L${cx},${cy + radius * 0.12} L${cx + radius * 0.06},${cy + radius * 0.06} Z`}
        fill={config.accentColor}
      />
      {config.expression === "excited" ? (
        <ellipse cx={cx} cy={mouthY} rx={mouthWidth} ry={mouthWidth * 0.6} fill="rgba(255,255,255,0.9)" />
      ) : config.expression === "curious" ? (
        <circle cx={cx} cy={mouthY} r={mouthWidth * 0.4} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={radius * 0.045} />
      ) : config.expression === "sleepy" ? (
        <path d={`M${cx - mouthWidth * 0.6},${mouthY} L${cx + mouthWidth * 0.6},${mouthY}`} stroke="rgba(255,255,255,0.7)" strokeWidth={radius * 0.04} strokeLinecap="round" />
      ) : config.expression === "mischief" || config.expression === "confident" ? (
        <path d={`M${cx - mouthWidth},${mouthY + mouthWidth * 0.1} Q${cx + mouthWidth * 0.3},${mouthY - mouthWidth * 0.3} ${cx + mouthWidth},${mouthY - mouthWidth * 0.2}`} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={radius * 0.045} strokeLinecap="round" />
      ) : (
        <path d={`M${cx - mouthWidth},${mouthY - mouthWidth * 0.1} Q${cx},${mouthY + mouthWidth * 0.5} ${cx + mouthWidth},${mouthY - mouthWidth * 0.1}`} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={radius * 0.045} strokeLinecap="round" />
      )}
      {renderAccessory()}
    </svg>
  );
}
