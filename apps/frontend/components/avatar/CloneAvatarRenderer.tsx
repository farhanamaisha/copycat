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

function isLightFurColor(color: string) {
  const hex = color.replace("#", "");
  if (!/^[\da-f]{6}$/i.test(hex)) return true;

  const channels = [0, 2, 4].map((index) =>
    Number.parseInt(hex.slice(index, index + 2), 16) / 255,
  );
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );

  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722 > 0.4;
}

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
  const backgroundId = `clone-background-${id}`;
  const furId = `clone-fur-${id}`;
  const muzzleId = `clone-muzzle-${id}`;
  const earId = `clone-ear-${id}`;
  const irisId = `clone-iris-${id}`;
  const hoodieId = `clone-clothing-${id}`;
  const portraitClipId = `clone-portrait-${id}`;
  const outline =
    config.visualStyle === "cyber"
      ? "#37254e"
      : config.visualStyle === "soft-cute"
        ? "#80606c"
        : "#58414b";
  const outlineWidth =
    config.visualStyle === "anime"
      ? 1.8
      : config.visualStyle === "3d-cartoon"
        ? 2.2
        : 1.45;
  const clothingColor =
    config.clothing === "royal" ? "#d9a63d" : config.accentColor;
  const furMarkColor = isLightFurColor(config.baseColor)
    ? "rgba(64,43,50,0.52)"
    : "rgba(255,247,240,0.58)";
  const headShadeId = `clone-head-shade-${id}`;
  const headPath = `M100 37
    C92 31 86 34 81 42
    C73 36 65 39 62 48
    C53 43 46 49 49 59
    C39 55 33 63 39 73
    C30 77 31 86 40 91
    C34 95 35 101 43 105
    C36 110 39 117 50 121
    C45 131 52 139 63 139
    C70 148 80 149 88 144
    Q96 151 100 146
    Q104 151 112 144
    C120 149 130 148 137 139
    C148 139 155 131 150 121
    C161 117 164 110 157 105
    C165 101 166 95 160 91
    C169 86 170 77 161 73
    C167 63 161 55 151 59
    C154 49 147 43 138 48
    C135 39 127 36 119 42
    C114 34 108 31 100 37Z`;

  function renderEar(side: -1 | 1) {
    const mirror = side === 1 ? "translate(200 0) scale(-1 1)" : undefined;
    const shape =
      config.earStyle === "rounded"
        ? "M43 78 C33 73 29 58 31 38 C32 25 39 21 47 26 C62 35 73 52 80 69 Q64 78 43 78Z"
        : "M43 79 C35 73 27 41 29 24 C30 15 39 15 48 22 C64 34 76 51 82 69 Q65 78 43 79Z";

    return (
      <g key={side} transform={mirror}>
        <path
          d={shape}
          fill={`url(#${furId})`}
          stroke={outline}
          strokeWidth={outlineWidth}
          strokeLinejoin="round"
        />
        <path
          d={
            config.earStyle === "rounded"
              ? "M43 69 C37 61 36 44 38 34 C39 29 43 29 47 33 C58 42 67 54 71 65 Q58 71 43 69Z"
              : "M43 69 C38 59 35 40 35 29 C36 25 40 27 44 31 C55 42 65 54 71 66 Q57 72 43 69Z"
          }
          fill={`url(#${earId})`}
          opacity={0.92}
        />
        <path
          d="M44 63 Q48 48 57 41"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d={headPath} fill={`url(#${headShadeId})`} />
        {config.earStyle === "folded" && (
          <path
            d="M29 24 Q42 19 49 31 Q42 27 36 35Z"
            fill={config.baseColor}
            stroke={outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}
        {config.earStyle === "fluffy" && (
          <g
            fill="none"
            stroke={config.baseColor}
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M38 31 Q43 36 46 42" />
            <path d="M46 27 Q50 34 53 39" />
            <path d="M55 35 Q59 41 61 46" />
          </g>
        )}
      </g>
    );
  }

  function renderEye(x: number, wink: boolean) {
    const closed =
      config.eyeStyle === "sleepy" ||
      config.expression === "sleepy" ||
      (config.eyeStyle === "wink" && wink);
    const eyeScale =
      config.expression === "excited" || config.visualStyle === "anime"
        ? 1.08
        : config.eyeStyle === "serious"
          ? 0.88
          : 1;

    if (closed) {
      return (
        <g key={x} transform={`translate(${x} 89) scale(${eyeScale} 1)`}>
          <path
            d="M-14 1 Q0 -10 14 1"
            fill="none"
            stroke={outline}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M-11 0 Q0 -6 11 0"
            fill="none"
            stroke={config.eyeColor}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {config.eyeStyle === "sleepy" && (
            <path
              d="M10 -12 L13 -16 M14 -10 L18 -12"
              stroke={outline}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          )}
        </g>
      );
    }

    return (
      <g key={x} transform={`translate(${x} 89) scale(${eyeScale})`}>
        <path
          d="M-16 0 C-11 -15 -4 -19 0 -18 C7 -18 13 -11 16 0 C11 13 5 18 0 17 C-7 17 -13 11 -16 0Z"
          fill="#392b37"
          stroke={outline}
          strokeWidth="1.5"
        />
        {config.eyeStyle === "star" ? (
          <path
            d="M0 -12 L3 -4 L11 -3 L5 2 L7 10 L0 6 L-7 10 L-5 2 L-11 -3 L-3 -4Z"
            fill={config.eyeColor}
            stroke="#3d2937"
            strokeWidth="1"
          />
        ) : config.eyeStyle === "heart" ? (
          <path
            d="M0 10 C-3 7 -10 1 -10 -4 C-10 -10 -3 -11 0 -5 C3 -11 10 -10 10 -4 C10 1 3 7 0 10Z"
            fill={config.eyeColor}
            stroke="#3d2937"
            strokeWidth="1"
          />
        ) : (
          <>
            <ellipse
              cx="0"
              cy="1"
              rx={config.eyeStyle === "serious" ? 7 : 11}
              ry={config.eyeStyle === "serious" ? 10 : 14}
              fill={`url(#${irisId})`}
            />
            <ellipse
              cx="0.5"
              cy="1"
              rx="4.3"
              ry={config.eyeStyle === "serious" ? 8 : 10}
              fill="#201a24"
            />
          </>
        )}
        <ellipse cx="-4" cy="-6.5" rx="3.4" ry="4.1" fill="white" />
        <ellipse cx="4.5" cy="5" rx="1.7" ry="2" fill="#fff7ee" opacity="0.9" />
        {(config.expression === "cool" ||
          config.expression === "confident" ||
          config.eyeStyle === "serious") && (
          <path
            d="M-15 -5 Q0 -18 15 -5 L15 -16 L-15 -16Z"
            fill={`url(#${furId})`}
            opacity="0.86"
          />
        )}
      </g>
    );
  }

  function renderFurPattern() {
    if (config.pattern === "none") return null;

    if (config.pattern === "waves") {
      return (
        <g
          fill="none"
          stroke={furMarkColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        >
          <path d="M77 53 Q85 60 80 70" />
          <path d="M94 45 Q101 54 96 66" />
          <path d="M111 48 Q119 57 114 68" />
          <path d="M43 91 Q51 96 45 103" />
          <path d="M157 91 Q149 96 155 103" />
        </g>
      );
    }

    if (config.pattern === "stars") {
      return (
        <g fill="#fff4e8" opacity="0.82">
          <path d="M80 53 L82 58 L87 60 L82 62 L80 67 L78 62 L73 60 L78 58Z" />
          <path d="M120 59 L121.5 63 L125 64.5 L121.5 66 L120 70 L118.5 66 L115 64.5 L118.5 63Z" />
          <circle cx="88" cy="74" r="1.5" />
          <circle cx="113" cy="78" r="1.3" />
        </g>
      );
    }

    return (
      <g>
        <g
          fill="none"
          stroke={furMarkColor}
          strokeWidth="3.2"
          strokeLinecap="round"
        >
          <path d="M82 47 Q88 55 85 68" />
          <path d="M99 42 Q104 52 101 66" />
          <path d="M116 47 Q121 55 117 68" />
          <path d="M48 77 Q58 83 54 94" />
          <path d="M152 77 Q142 83 146 94" />
          <path d="M43 103 Q52 107 49 115" />
          <path d="M157 103 Q148 107 151 115" />
        </g>
        <g fill={furMarkColor} opacity="0.68">
          <circle cx="54" cy="98" r="2" />
          <circle cx="61" cy="103" r="1.5" />
          <circle cx="146" cy="98" r="2" />
          <circle cx="139" cy="103" r="1.5" />
        </g>
      </g>
    );
  }

  function renderAccessory() {
    switch (config.accessory) {
      case "glasses":
        return (
          <g
            fill="rgba(255,255,255,0.12)"
            stroke={config.visualStyle === "cyber" ? config.accentColor : "#e8d9da"}
            strokeWidth="2"
          >
            <circle cx="75" cy="89" r="18" />
            <circle cx="125" cy="89" r="18" />
            <path d="M93 88 Q100 84 107 88" fill="none" />
            <path d="M57 87 L49 84 M143 87 L151 84" fill="none" />
          </g>
        );
      case "sunglasses":
        return (
          <g>
            <path d="M58 81 Q75 76 91 82 L88 96 Q75 103 63 95Z" fill="#1c2432" />
            <path d="M109 82 Q125 76 142 81 L137 95 Q125 103 112 96Z" fill="#1c2432" />
            <path d="M91 84 Q100 80 109 84" fill="none" stroke="#252337" strokeWidth="3" />
            <path d="M66 84 L78 81" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
            <path d="M116 84 L128 81" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
          </g>
        );
      case "headphones":
        return (
          <g fill="none" stroke={config.accentColor} strokeWidth="7" strokeLinecap="round">
            <path d="M42 75 Q43 24 100 25 Q157 24 158 75" />
            <path d="M41 66 L41 91 M159 66 L159 91" strokeWidth="11" />
            <path d="M41 68 L41 89 M159 68 L159 89" stroke="#fff" strokeWidth="3" opacity="0.55" />
          </g>
        );
      case "crown":
        return (
          <g>
            <path
              d="M70 45 L65 23 L82 34 L100 15 L118 34 L135 23 L130 47Z"
              fill="#f6c85f"
              stroke="#9a672b"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M70 44 L130 44 L127 51 L73 51Z" fill="#e9a93d" />
            <circle cx="100" cy="37" r="3" fill="#f8f2ff" />
          </g>
        );
      case "hat":
        return (
          <g fill={config.accentColor} stroke={outline} strokeWidth="1.5">
            <path d="M72 43 Q73 19 99 18 Q126 18 128 43Z" />
            <path d="M62 43 Q99 36 138 43 Q136 50 99 50 Q67 49 62 43Z" />
          </g>
        );
      case "beret":
        return (
          <g fill={config.accentColor} stroke={outline} strokeWidth="1.5">
            <path d="M67 43 Q69 21 99 22 Q128 23 132 42 Q106 50 67 43Z" />
            <circle cx="105" cy="22" r="4" />
            <path d="M73 43 Q100 48 128 42" fill="none" stroke="rgba(255,255,255,0.55)" />
          </g>
        );
      case "bow":
        return (
          <g fill={config.accentColor} stroke={outline} strokeWidth="1.5">
            <path d="M145 48 Q128 31 127 48 Q128 60 145 54 Q162 62 165 49 Q163 35 145 48Z" />
            <circle cx="145" cy="51" r="5" fill="#ffe4ed" />
          </g>
        );
      case "halo":
        return (
          <ellipse
            cx="100"
            cy="17"
            rx="27"
            ry="7"
            fill="none"
            stroke="#f7cf67"
            strokeWidth="4"
          />
        );
      case "flower":
        return (
          <g transform="translate(151 49)">
            {[0, 1, 2, 3, 4].map((petal) => (
              <ellipse
                key={petal}
                cy="-8"
                rx="5"
                ry="9"
                fill={config.accentColor}
                transform={`rotate(${petal * 72})`}
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="1"
              />
            ))}
            <circle r="4" fill="#f6c85f" />
          </g>
        );
      case "ninja-mask":
        return (
          <g>
            <path
              d="M49 82 Q100 72 151 82 L145 108 Q100 119 55 108Z"
              fill={config.accentColor}
              stroke={outline}
              strokeWidth="2"
            />
            <path
              d="M61 88 Q75 84 88 87 M112 87 Q126 84 139 88"
              fill="none"
              stroke="rgba(255,255,255,0.55)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        );
      case "space-helmet":
        return (
          <circle
            cx="100"
            cy="91"
            r="78"
            fill="rgba(181,229,255,0.12)"
            stroke={config.accentColor}
            strokeWidth="3"
            opacity="0.8"
          />
        );
      case "scarf":
        return (
          <g>
            <path
              d="M48 140 Q100 159 152 140 L147 153 Q100 171 53 153Z"
              fill={config.accentColor}
              stroke={outline}
              strokeWidth="1.5"
            />
            <path d="M119 151 L137 153 L132 181 L116 174Z" fill={config.accentColor} stroke={outline} strokeWidth="1.5" />
          </g>
        );
      case "necklace":
        return (
          <g fill="none" stroke={config.accentColor} strokeWidth="3">
            <path d="M66 147 Q100 171 134 147" />
            <path d="M94 164 L100 173 L106 164Z" fill="#f6c85f" />
          </g>
        );
      case "tie":
        return (
          <path
            d="M92 146 L108 146 L105 157 L111 180 L100 188 L89 180 L95 157Z"
            fill={config.accentColor}
            stroke={outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        );
      default:
        return null;
    }
  }

  const mouth = (() => {
    switch (config.expression) {
      case "excited":
        return (
          <g>
            <ellipse cx="100" cy="126" rx="7" ry="9" fill="#643c4e" />
            <ellipse cx="100" cy="131" rx="4" ry="3" fill="#ed8a9e" />
          </g>
        );
      case "mischief":
        return (
          <path
            d="M91 123 Q100 130 108 120 Q112 117 114 119"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        );
      case "confident":
        return (
          <path
            d="M91 123 Q100 129 109 121"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        );
      case "serious":
        return (
          <path
            d="M94 124 L106 124"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        );
      case "sleepy":
        return (
          <path
            d="M94 124 Q100 127 106 124"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case "cool":
        return (
          <path
            d="M91 123 Q100 127 109 122"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        );
      default:
        return (
          <path
            d="M100 115 Q100 122 93 124 M100 122 Q107 125 111 121"
            fill="none"
            stroke="#68424b"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
    }
  })();

  const isDarkBackground = config.backgroundStyle === "dark";
  const isCyber = config.visualStyle === "cyber";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Clone avatar: ${config.avatarId}`}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={backgroundId} x1="0" y1="0" x2="1" y2="1">
          <stop
            offset="0%"
            stopColor={isDarkBackground ? "#272341" : config.accentColor}
            stopOpacity={isDarkBackground ? 1 : 0.68}
          />
          <stop offset="100%" stopColor="#d9c6ff" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={furId} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#fff8f1" />
          <stop offset="20%" stopColor={config.baseColor} />
          <stop offset="82%" stopColor={config.baseColor} />
          <stop offset="100%" stopColor={config.baseColor} stopOpacity="0.82" />
        </linearGradient>
        <radialGradient id={headShadeId} cx="50%" cy="34%" r="74%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#312431" stopOpacity="0.24" />
        </radialGradient>
        <radialGradient id={muzzleId} cx="50%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#fffefa" />
          <stop offset="100%" stopColor="#f4e8e2" />
        </radialGradient>
        <linearGradient id={earId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffc2be" />
          <stop offset="100%" stopColor="#df8195" />
        </linearGradient>
        <radialGradient id={irisId} cx="35%" cy="28%" r="75%">
          <stop offset="0%" stopColor="#fff2c7" />
          <stop offset="32%" stopColor={config.eyeColor} />
          <stop offset="100%" stopColor={config.eyeColor} stopOpacity="0.72" />
        </radialGradient>
        <linearGradient id={hoodieId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={clothingColor} />
          <stop offset="100%" stopColor={config.clothing === "ninja" ? "#26334b" : config.accentColor} />
        </linearGradient>
        <clipPath id={portraitClipId}>
          <circle cx="100" cy="100" r="95" />
        </clipPath>
      </defs>

      <circle cx="100" cy="100" r="96" fill={`url(#${backgroundId})`} />
      {config.backgroundStyle === "solid" && (
        <circle cx="100" cy="100" r="96" fill={config.accentColor} />
      )}
      {config.backgroundStyle === "glow" && (
        <circle cx="100" cy="81" r="57" fill="#fff" opacity="0.16" />
      )}
      {config.backgroundStyle === "dark" && (
        <circle cx="100" cy="100" r="92" fill="#171629" opacity="0.72" />
      )}

      <g clipPath={`url(#${portraitClipId})`}>
        {isCyber && (
          <circle
            cx="100"
            cy="100"
            r="91"
            fill="none"
            stroke={config.accentColor}
            strokeWidth="2"
            opacity="0.65"
          />
        )}

        {config.visualStyle === "fantasy" && (
          <g fill="#fff6d8">
            <path d="M25 67 L28 74 L35 77 L28 80 L25 87 L22 80 L15 77 L22 74Z" />
            <path d="M169 119 L171 124 L176 126 L171 128 L169 133 L167 128 L162 126 L167 124Z" />
            <circle cx="162" cy="50" r="2" />
          </g>
        )}

        {config.clothing === "hoodie" && (
          <path
            d="M49 157 C48 137 60 124 78 123 L100 140 L122 123 C141 124 153 138 151 158 L176 201 L24 201Z"
            fill={`url(#${hoodieId})`}
            stroke={outline}
            strokeWidth={outlineWidth}
            strokeLinejoin="round"
          />
        )}
        {config.clothing !== "none" && config.clothing !== "hoodie" && (
          <path
            d="M35 200 C39 169 53 151 73 145 L100 157 L127 145 C148 151 162 169 165 200Z"
            fill={config.clothing === "royal" ? "#d9a63d" : `url(#${hoodieId})`}
            stroke={outline}
            strokeWidth={outlineWidth}
            strokeLinejoin="round"
          />
        )}
        {config.clothing === "none" && (
          <path
            d="M35 200 C39 169 54 151 74 145 L100 159 L126 145 C147 151 161 169 165 200Z"
            fill={config.baseColor}
            stroke={outline}
            strokeWidth={outlineWidth}
            strokeLinejoin="round"
          />
        )}

        {config.clothing === "hoodie" && (
          <g fill="none" stroke="rgba(255,255,255,0.52)" strokeLinecap="round">
            <path d="M70 143 Q79 161 100 170 Q121 161 130 143" strokeWidth="3" />
            <path d="M83 171 L79 198 M117 171 L121 198" strokeWidth="4" />
            <circle cx="78" cy="168" r="3.5" fill="#f4d6ce" stroke="#765568" strokeWidth="1.5" />
            <circle cx="122" cy="168" r="3.5" fill="#f4d6ce" stroke="#765568" strokeWidth="1.5" />
            <path d="M94 184 Q100 178 106 184 Q100 192 94 184Z" fill="#fff4eb" stroke="none" />
          </g>
        )}
        {config.clothing === "jacket" && (
          <path
            d="M100 151 L91 165 L100 200 L109 165Z"
            fill="rgba(255,255,255,0.18)"
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="1.5"
          />
        )}
        {config.clothing === "sweater" && (
          <path
            d="M47 174 Q100 184 153 174 M44 182 Q100 192 156 182"
            fill="none"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth="2"
          />
        )}
        {config.clothing === "space" && (
          <g fill="none" stroke="#fff" opacity="0.75">
            <circle cx="100" cy="175" r="8" strokeWidth="2" />
            <path d="M100 168 V182 M93 175 H107" strokeWidth="1.4" />
          </g>
        )}
        {config.clothing === "royal" && (
          <path d="M63 164 Q100 177 137 164" fill="none" stroke="#fff0b0" strokeWidth="3" />
        )}
        {config.clothing === "ninja" && (
          <path d="M63 164 Q100 177 137 164" fill="none" stroke={config.accentColor} strokeWidth="3" />
        )}

        <path
          d="M68 134 Q82 145 100 140 Q118 145 132 134 L145 171 Q100 188 55 171Z"
          fill={`url(#${muzzleId})`}
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.2"
        />
        <g
          fill="none"
          stroke="rgba(255,255,255,0.7)"
          strokeWidth="1.4"
          strokeLinecap="round"
        >
          <path d="M77 148 Q82 154 84 162 M88 151 Q91 160 91 166 M112 151 Q109 160 109 166 M123 148 Q118 154 116 162" />
        </g>

        {[-1, 1].map((side) => renderEar(side as -1 | 1))}

        {config.earStyle === "fluffy" && (
          <g fill="none" stroke={config.baseColor} strokeWidth="3" strokeLinecap="round">
            <path d="M36 47 L42 52 L44 46 M45 38 L50 45 L54 39" />
            <path d="M164 47 L158 52 L156 46 M155 38 L150 45 L146 39" />
          </g>
        )}

        <path
          d={headPath}
          fill={outline}
          opacity="0.2"
          transform="translate(0 2)"
        />
        <path
          d={headPath}
          fill={`url(#${furId})`}
          stroke={outline}
          strokeWidth={outlineWidth}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <path
          d="M100 43 C92 55 94 67 87 78 C80 88 72 96 73 110 C74 124 86 137 100 140 C114 137 126 124 127 110 C128 96 120 88 113 78 C106 67 108 55 100 43Z"
          fill={`url(#${muzzleId})`}
          opacity="0.98"
        />
        <ellipse cx="79" cy="116" rx="20" ry="15" fill={`url(#${muzzleId})`} />
        <ellipse cx="121" cy="116" rx="20" ry="15" fill={`url(#${muzzleId})`} />
        <path
          d="M61 126 Q68 138 79 132 M139 126 Q132 138 121 132"
          fill="none"
          stroke="rgba(255,255,255,0.82)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {renderFurPattern()}

        <g
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M47 78 Q42 84 43 89 M39 95 Q43 99 47 99 M45 112 Q50 116 54 116" />
          <path d="M153 78 Q158 84 157 89 M161 95 Q157 99 153 99 M155 112 Q150 116 146 116" />
          <path d="M67 54 Q74 49 79 53 M133 54 Q126 49 121 53" />
        </g>
        <g
          fill="none"
          stroke={config.visualStyle === "soft-cute" ? "#fff7ef" : "#513b46"}
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity={config.visualStyle === "soft-cute" ? 0.38 : 0.25}
        >
          <path d="M44 76 Q40 82 42 87 M39 85 L35 88 M43 91 L38 94 M43 108 L38 112" />
          <path d="M156 76 Q160 82 158 87 M161 85 L165 88 M157 91 L162 94 M157 108 L162 112" />
          <path d="M59 66 Q65 62 70 64 M74 58 Q79 55 83 58 M141 66 Q135 62 130 64 M126 58 Q121 55 117 58" />
        </g>
        <g
          fill="none"
          stroke="rgba(255,247,240,0.55)"
          strokeWidth="1.15"
          strokeLinecap="round"
        >
          <path d="M65 76 Q70 71 76 72 M71 69 Q77 64 82 66 M134 76 Q129 71 123 72 M128 69 Q122 64 117 66" />
          <path d="M50 99 Q57 103 58 110 M150 99 Q143 103 142 110 M61 130 Q67 135 73 135 M139 130 Q133 135 127 135" />
          <path d="M79 134 Q84 140 89 141 M121 134 Q116 140 111 141" />
        </g>

        <ellipse cx="65" cy="117" rx="10" ry="5" fill="#f29aa4" opacity="0.32" />
        <ellipse cx="135" cy="117" rx="10" ry="5" fill="#f29aa4" opacity="0.32" />
        <g fill="#9c7180" opacity="0.34">
          <circle cx="68" cy="118" r="1" />
          <circle cx="72" cy="121" r="0.8" />
          <circle cx="132" cy="118" r="1" />
          <circle cx="128" cy="121" r="0.8" />
        </g>

        {renderEye(75, false)}
        {renderEye(125, true)}

        <path
          d="M92 108 Q95 104 100 108 Q105 104 108 108 Q106 115 100 117 Q94 115 92 108Z"
          fill="#ef8291"
          stroke="#a95768"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M97 108 Q100 110 103 108" fill="none" stroke="#ffd0ce" strokeWidth="1.2" />
        {mouth}
        {(config.visualStyle === "soft-cute" ||
          config.visualStyle === "3d-cartoon") && (
          <path
            d="M55 73 Q63 55 83 52 M117 52 Q137 55 145 73"
            fill="none"
            stroke="#fffaf4"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.42"
          />
        )}

        <g
          fill="none"
          stroke="rgba(255,250,247,0.9)"
          strokeWidth="1.25"
          strokeLinecap="round"
        >
          <path d="M76 116 Q54 110 27 105 M76 121 Q53 120 24 123 M78 126 Q57 130 32 140" />
          <path d="M124 116 Q146 110 173 105 M124 121 Q147 120 176 123 M122 126 Q143 130 168 140" />
        </g>

        {config.expression === "excited" && (
          <g fill="#fff4e5">
            <path d="M58 73 L60 77 L64 78.5 L60 80 L58 84 L56 80 L52 78.5 L56 77Z" />
            <path d="M143 72 L144.5 75.5 L148 77 L144.5 78.5 L143 82 L141.5 78.5 L138 77 L141.5 75.5Z" />
          </g>
        )}

        {config.accessory === "scarf" && (
          <g>
            <path d="M49 144 Q100 160 151 144 L147 155 Q100 171 53 155Z" fill={config.accentColor} stroke={outline} strokeWidth="1.5" />
            <path d="M119 153 L137 155 L132 184 L116 177Z" fill={config.accentColor} stroke={outline} strokeWidth="1.5" />
          </g>
        )}
        {config.accessory === "necklace" && (
          <g fill="none" stroke={config.accentColor} strokeWidth="2.5">
            <path d="M68 151 Q100 171 132 151" />
            <path d="M95 166 L100 174 L105 166Z" fill="#f6c85f" />
          </g>
        )}
        {config.accessory === "tie" && (
          <path d="M93 150 L107 150 L104 160 L111 182 L100 190 L89 182 L96 160Z" fill={config.accentColor} stroke={outline} strokeWidth="1.5" />
        )}
        {config.accessory === "space-helmet" && renderAccessory()}
      </g>

      {config.accessory !== "scarf" &&
        config.accessory !== "necklace" &&
        config.accessory !== "tie" &&
        config.accessory !== "space-helmet" &&
        renderAccessory()}

      <circle
        cx="100"
        cy="100"
        r="94"
        fill="none"
        stroke="rgba(255,255,255,0.78)"
        strokeWidth={config.visualStyle === "anime" ? 2.5 : 1.8}
      />
      {isCyber && (
        <circle
          cx="100"
          cy="100"
          r="90"
          fill="none"
          stroke={config.accentColor}
          strokeWidth="1"
          opacity="0.8"
        />
      )}
    </svg>
  );
}
