"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { getCloneAvatarCatalog } from "@/services/api/clone.api";
import type {
  CloneAvatarCatalog,
  CloneAvatarCatalogEntry,
  CloneAvatarConfig,
  CloneAvatarSupports,
} from "@/types/clone-avatar";
import {
  CloneAvatarSVG,
  DEFAULT_AVATAR,
  normalizeCloneAvatarConfig,
} from "./CloneAvatarRenderer";

export type { CloneAvatarConfig } from "@/types/clone-avatar";

const CloneAvatar3DPreview = dynamic(
  () =>
    import("./CloneAvatar3DPreview").then(
      (module) => module.CloneAvatar3DPreview,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-xs text-white/40">
        Loading 3D preview...
      </div>
    ),
  },
);

type CustomizationSection =
  | "fur"
  | "eyes"
  | "clothing"
  | "accessories"
  | "expression"
  | "style";

type PreviewMode = "app" | "3d";

const SUPPORT_KEYS: Array<{
  config: Exclude<keyof CloneAvatarConfig, "avatarId">;
  supported: keyof CloneAvatarSupports;
}> = [
  { config: "baseColor", supported: "baseColors" },
  { config: "accentColor", supported: "accentColors" },
  { config: "eyeColor", supported: "eyeColors" },
  { config: "eyeStyle", supported: "eyeStyles" },
  { config: "earStyle", supported: "earStyles" },
  { config: "accessory", supported: "accessories" },
  { config: "expression", supported: "expressions" },
  { config: "backgroundStyle", supported: "backgroundStyles" },
  { config: "pattern", supported: "patterns" },
  { config: "clothing", supported: "clothing" },
  { config: "visualStyle", supported: "visualStyles" },
];

const SUPPORT_KEY_BY_OPTION: Record<
  keyof CloneAvatarCatalog["options"],
  keyof CloneAvatarSupports
> = {
  baseColors: "baseColors",
  accentColors: "accentColors",
  eyeColors: "eyeColors",
  eyeStyles: "eyeStyles",
  earStyles: "earStyles",
  accessories: "accessories",
  expressions: "expressions",
  backgroundStyles: "backgroundStyles",
  patterns: "patterns",
  clothing: "clothing",
  visualStyles: "visualStyles",
};

function getSupportedValues(
  catalog: CloneAvatarCatalog,
  avatar: CloneAvatarCatalogEntry,
  key: keyof CloneAvatarCatalog["options"],
) {
  const supported = avatar.supported[SUPPORT_KEY_BY_OPTION[key]];
  return catalog.options[key].filter(({ value }) => supported.includes(value));
}

function createConfigForAvatar(
  avatar: CloneAvatarCatalogEntry,
): CloneAvatarConfig {
  return { ...avatar.defaults };
}

function randomizeConfig(
  avatar: CloneAvatarCatalogEntry,
): CloneAvatarConfig {
  const next = { ...avatar.defaults };
  for (const { config, supported } of SUPPORT_KEYS) {
    const values = avatar.supported[supported];
    Object.assign(next, {
      [config]: values[Math.floor(Math.random() * values.length)],
    });
  }
  return next;
}

interface CloneAvatarBuilderProps {
  initialConfig?: CloneAvatarConfig;
  cloneName?: string;
  onSave: (config: CloneAvatarConfig) => Promise<CloneAvatarConfig>;
  onReset: () => Promise<CloneAvatarConfig>;
}

export function CloneAvatarBuilder({
  initialConfig = DEFAULT_AVATAR,
  cloneName = "Your Clone",
  onSave,
  onReset,
}: CloneAvatarBuilderProps) {
  const [config, setConfig] = useState(() =>
    normalizeCloneAvatarConfig(initialConfig),
  );
  const [catalog, setCatalog] = useState<CloneAvatarCatalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [activeSection, setActiveSection] =
    useState<CustomizationSection>("fur");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("app");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCloneAvatarCatalog()
      .then((result) => {
        if (active) setCatalog(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogError(
            error instanceof Error
              ? error.message
              : "Could not load the Clone avatar gallery.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedAvatar =
    catalog?.avatars.find((avatar) => avatar.id === config.avatarId) ??
    catalog?.avatars[0] ??
    null;
  const visibleAvatars = useMemo(() => {
    if (!catalog) return [];
    const normalizedSearch = search.trim().toLowerCase();
    return catalog.avatars.filter((avatar) => {
      const matchesCategory =
        category === "All" || avatar.category === category;
      const matchesSearch =
        !normalizedSearch ||
        `${avatar.name} ${avatar.description} ${avatar.category}`
          .toLowerCase()
          .includes(normalizedSearch);
      return matchesCategory && matchesSearch;
    });
  }, [catalog, category, search]);

  const update = useCallback(
    <K extends keyof CloneAvatarConfig>(
      key: K,
      value: CloneAvatarConfig[K],
    ) => {
      setConfig((previous) => ({ ...previous, [key]: value }));
      setSaved(false);
      setActionError(null);
    },
    [],
  );

  function chooseAvatar(avatar: CloneAvatarCatalogEntry) {
    setConfig(createConfigForAvatar(avatar));
    setSaved(false);
    setActionError(null);
  }

  function handleSurpriseMe() {
    if (!catalog || saving) return;
    const avatar =
      catalog.avatars[Math.floor(Math.random() * catalog.avatars.length)];
    setConfig(randomizeConfig(avatar));
    setSaved(false);
    setActionError(null);
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      setConfig(normalizeCloneAvatarConfig(await onSave(config)));
      setSaved(true);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not save appearance.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (saving) return;
    setSaving(true);
    setActionError(null);
    try {
      setConfig(normalizeCloneAvatarConfig(await onReset()));
      setSaved(true);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not reset appearance.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function retryCatalog() {
    setCatalogError(null);
    try {
      setCatalog(await getCloneAvatarCatalog());
    } catch (error) {
      setCatalogError(
        error instanceof Error
          ? error.message
          : "Could not load the Clone avatar gallery.",
      );
    }
  }

  if (catalogError) {
    return (
      <div className="rounded-xl border border-red-400/20 bg-red-400/[0.05] p-4">
        <p role="alert" className="mb-3 text-sm text-red-400">
          {catalogError}
        </p>
        <button
          type="button"
          onClick={() => void retryCatalog()}
          className="rounded-lg border border-white/[0.1] px-3 py-2 text-xs text-white/70 hover:bg-white/[0.05]"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!catalog || !selectedAvatar) {
    return (
      <p className="py-8 text-center text-sm text-white/40">
        Loading Clone styles...
      </p>
    );
  }

  const sections: Array<{
    id: CustomizationSection;
    label: string;
    icon: string;
  }> = [
    { id: "fur", label: "Fur", icon: "🎨" },
    { id: "eyes", label: "Eyes", icon: "👀" },
    { id: "clothing", label: "Clothing", icon: "🧥" },
    { id: "accessories", label: "Accessories", icon: "✨" },
    { id: "expression", label: "Expression", icon: "😺" },
    { id: "style", label: "Style", icon: "🌈" },
  ];

  const tileClass = (isSelected: boolean) =>
    cn(
      "rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all",
      isSelected
        ? "border-[#4f9fff]/40 bg-[#4f9fff]/10 text-[#4f9fff]"
        : "border-white/[0.08] text-white/55 hover:border-white/[0.16] hover:bg-white/[0.04] hover:text-white/80",
    );

  function renderColorSwatches(
    key: "baseColor" | "accentColor" | "eyeColor",
    values: Array<{ value: string; label: string }>,
  ) {
    return (
      <div className="flex flex-wrap gap-2">
        {values.map((option) => (
          <button
            key={option.value}
            type="button"
            title={option.label}
            aria-label={option.label}
            aria-pressed={config[key] === option.value}
            onClick={() => update(key, option.value)}
            className={cn(
              "h-8 w-8 rounded-full border-2 transition-transform hover:scale-110",
              config[key] === option.value
                ? "scale-110 border-white shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                : "border-white/10",
            )}
            style={{ backgroundColor: option.value }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <p className="text-[18px] font-bold text-white">
          Choose Your Clone&apos;s Look
        </p>
        <p className="mt-1 text-[12px] text-white/40">
          Your Clone. Your Style. Choose a character, then make it yours.
        </p>
      </header>

      <section aria-label="Clone avatar gallery" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search cat styles..."
            aria-label="Search avatar styles"
            className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/30 focus:border-[#4f9fff]/40"
          />
          <button
            type="button"
            onClick={handleSurpriseMe}
            disabled={saving}
            className="rounded-xl border border-[#a78bfa]/25 bg-[#a78bfa]/[0.08] px-4 py-2.5 text-xs font-semibold text-[#c4b5fd] transition-colors hover:bg-[#a78bfa]/15 disabled:opacity-50"
          >
            ✨ Surprise Me
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {catalog.categories.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setCategory(item.value)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors",
                category === item.value
                  ? "border-[#4f9fff]/35 bg-[#4f9fff]/10 text-[#4f9fff]"
                  : "border-white/[0.08] text-white/45 hover:text-white/75",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {visibleAvatars.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {visibleAvatars.map((avatar) => {
              const isSelected = avatar.id === config.avatarId;
              return (
                <button
                  key={avatar.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => chooseAvatar(avatar)}
                  className={cn(
                    "group rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5",
                    isSelected
                      ? "border-[#4f9fff]/45 bg-[#4f9fff]/[0.08] shadow-[0_0_24px_rgba(79,159,255,0.08)]"
                      : "border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.04]",
                  )}
                >
                  <div className="relative mx-auto mb-2 aspect-square w-full max-w-[120px] overflow-hidden rounded-xl bg-black/10">
                    <CloneAvatarSVG
                      config={isSelected ? config : avatar.defaults}
                      size={120}
                    />
                    {isSelected && (
                      <span className="absolute right-2 top-2 rounded-full bg-[#4f9fff] px-2 py-1 text-[9px] font-bold text-white">
                        SELECTED
                      </span>
                    )}
                  </div>
                  <span className="block truncate text-[12px] font-semibold text-white">
                    {avatar.name}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-white/40">
                    {avatar.category}
                  </span>
                  <span className="mt-1 block line-clamp-2 min-h-7 text-[10px] leading-4 text-white/35">
                    {avatar.description}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-white/[0.08] p-5 text-center text-sm text-white/40">
            No avatars match this search.
          </p>
        )}
      </section>

      <section
        aria-label="Customize selected Clone"
        className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border border-[#4f9fff]/20 bg-gradient-to-br from-[#4f9fff]/[0.05] to-[#a78bfa]/[0.03] p-3 sm:p-4 lg:grid-cols-[minmax(200px,0.85fr)_1.15fr] lg:p-5"
      >
        <div className="flex min-w-0 w-full flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-black/10 p-4 text-center">
          <div className="h-[220px] w-full max-w-[220px] overflow-hidden rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
            {previewMode === "app" ? (
              <div className="flex h-full w-full items-center justify-center bg-[#0d0d1a]">
                <CloneAvatarSVG
                  config={config}
                  size={200}
                  className="max-h-full max-w-full h-auto w-full"
                />
              </div>
            ) : (
              <CloneAvatar3DPreview config={config} />
            )}
          </div>
          <div
            role="group"
            aria-label="Avatar preview mode"
            className="mt-3 flex rounded-lg border border-white/[0.08] bg-white/[0.02] p-1"
          >
            {(
              [
                ["app", "In app"],
                ["3d", "3D preview"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={previewMode === mode}
                onClick={() => setPreviewMode(mode)}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-[10px] font-medium transition-colors",
                  previewMode === mode
                    ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                    : "text-white/45 hover:text-white/75",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[15px] font-bold text-white">
            {selectedAvatar.name}
          </p>
          <p className="text-[11px] text-white/40">{cloneName}</p>
          <p className="mt-2 text-[10px] text-white/35">
            {previewMode === "app"
              ? "In-app preview matches the avatar used across Copy Cat."
              : "Interactive 3D preview. Drag to rotate."}
          </p>
        </div>

        <div className="min-w-0">
          <div className="flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.02] p-1">
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  "shrink-0 rounded-lg px-2.5 py-2 text-[10px] font-medium transition-colors",
                  activeSection === section.id
                    ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                    : "text-white/45 hover:text-white/75",
                )}
              >
                <span aria-hidden="true">{section.icon} </span>
                {section.label}
              </button>
            ))}
          </div>

          <div className="mt-3 min-h-[230px] space-y-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            {activeSection === "fur" && (
              <>
                <div>
                  <p className="mb-2 text-[11px] font-semibold text-white/55">
                    Fur color
                  </p>
                  {renderColorSwatches(
                    "baseColor",
                    getSupportedValues(catalog, selectedAvatar, "baseColors"),
                  )}
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold text-white/55">
                    Accent color
                  </p>
                  {renderColorSwatches(
                    "accentColor",
                    getSupportedValues(catalog, selectedAvatar, "accentColors"),
                  )}
                </div>
              </>
            )}
            {activeSection === "eyes" && (
              <>
                <div>
                  <p className="mb-2 text-[11px] font-semibold text-white/55">
                    Eye color
                  </p>
                  {renderColorSwatches(
                    "eyeColor",
                    getSupportedValues(catalog, selectedAvatar, "eyeColors"),
                  )}
                </div>
                <ChoiceGrid
                  options={getSupportedValues(
                    catalog,
                    selectedAvatar,
                    "eyeStyles",
                  )}
                  value={config.eyeStyle}
                  onChange={(value) => update("eyeStyle", value)}
                  className={tileClass}
                />
                <ChoiceGrid
                  options={getSupportedValues(
                    catalog,
                    selectedAvatar,
                    "earStyles",
                  )}
                  value={config.earStyle}
                  onChange={(value) => update("earStyle", value)}
                  className={tileClass}
                />
              </>
            )}
            {activeSection === "clothing" && (
              <ChoiceGrid
                options={getSupportedValues(
                  catalog,
                  selectedAvatar,
                  "clothing",
                )}
                value={config.clothing}
                onChange={(value) => update("clothing", value)}
                className={tileClass}
              />
            )}
            {activeSection === "accessories" && (
              <ChoiceGrid
                options={getSupportedValues(
                  catalog,
                  selectedAvatar,
                  "accessories",
                )}
                value={config.accessory}
                onChange={(value) => update("accessory", value)}
                className={tileClass}
              />
            )}
            {activeSection === "expression" && (
              <ChoiceGrid
                options={getSupportedValues(
                  catalog,
                  selectedAvatar,
                  "expressions",
                )}
                value={config.expression}
                onChange={(value) => update("expression", value)}
                className={tileClass}
              />
            )}
            {activeSection === "style" && (
              <>
                <ChoiceGrid
                  options={getSupportedValues(
                    catalog,
                    selectedAvatar,
                    "visualStyles",
                  )}
                  value={config.visualStyle}
                  onChange={(value) => update("visualStyle", value)}
                  className={tileClass}
                />
                <ChoiceGrid
                  options={getSupportedValues(
                    catalog,
                    selectedAvatar,
                    "backgroundStyles",
                  )}
                  value={config.backgroundStyle}
                  onChange={(value) => update("backgroundStyle", value)}
                  className={tileClass}
                />
                <ChoiceGrid
                  options={getSupportedValues(
                    catalog,
                    selectedAvatar,
                    "patterns",
                  )}
                  value={config.pattern}
                  onChange={(value) => update("pattern", value)}
                  className={tileClass}
                />
              </>
            )}
          </div>
        </div>
      </section>

      {actionError && (
        <p role="alert" className="text-[12px] text-red-400">
          {actionError}
        </p>
      )}
      {saved && (
        <p role="status" className="text-[12px] text-emerald-400">
          Clone appearance saved.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-4">
        <button
          type="button"
          onClick={() => {
            setConfig(normalizeCloneAvatarConfig(initialConfig));
            setSaved(false);
            setActionError(null);
          }}
          disabled={saving}
          className="rounded-[9px] border border-white/[0.1] px-3 py-2 text-[11px] text-white/50 transition-colors hover:text-white/80 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={saving}
          className="rounded-[9px] border border-white/[0.1] px-3 py-2 text-[11px] text-white/50 transition-colors hover:border-red-400/30 hover:text-red-300 disabled:opacity-50"
        >
          Reset Appearance
        </button>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="ml-auto flex items-center gap-2 rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] px-5 py-2.5 text-[12px] font-semibold text-white shadow-[0_0_20px_rgba(79,159,255,0.2)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving..." : saved ? "✓ Saved" : "Save Changes"}
        </button>
      </div>
    </div>
  );
}

function ChoiceGrid({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: string; label: string; emoji?: string }>;
  value: string;
  onChange: (value: string) => void;
  className: (selected: boolean) => string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={className(value === option.value)}
        >
          {option.emoji && <span className="mr-1.5">{option.emoji}</span>}
          {option.label}
        </button>
      ))}
    </div>
  );
}
