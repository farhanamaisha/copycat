"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { deleteAccount } from "@/services/api/auth.api";
import {
  getCurrentUser,
  removeProfileAvatar,
  updateProfile,
  uploadProfileAvatar,
} from "@/services/api/user.api";
import {
  getMyClone,
  resetCloneAvatar,
  updateClone,
  updateCloneAvatar,
} from "@/services/api/clone.api";
import {
  CloneAvatarBuilder,
} from "@/components/avatar/CloneAvatarBuilder";
import {
  CloneAvatarSVG,
  DEFAULT_AVATAR,
  normalizeCloneAvatarConfig,
} from "@/components/avatar/CloneAvatarRenderer";
import type { CloneAvatarConfig } from "@/types/clone-avatar";

const TABS = ["Profile", "Clone"] as const;
type Tab = (typeof TABS)[number];

async function prepareAvatar(file: File): Promise<File> {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 10 MB.");
  }

  const image = await createImageBitmap(file);
  try {
    let dimension = Math.min(512, Math.max(image.width, image.height));
    while (dimension >= 128) {
      const scale = dimension / Math.max(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not process this image.");

      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.85, 0.7, 0.55, 0.4]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality),
        );
        if (blob && blob.size <= 512 * 1024) {
          return new File([blob], "profile-picture.jpg", {
            type: "image/jpeg",
          });
        }
      }

      dimension = Math.floor(dimension * 0.75);
    }
  } finally {
    image.close();
  }

  throw new Error("This image could not be compressed to the upload limit.");
}

interface ProfileForm {
  displayName: string;
  username: string;
  bio: string;
  email: string;
  avatarUrl: string;
}

export default function SettingsPage() {
  const { replaceUser, clearSession } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Profile");
  const [profile, setProfile] = useState<ProfileForm | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [avatarConfig, setAvatarConfig] =
    useState<CloneAvatarConfig>(DEFAULT_AVATAR);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [accountPassword, setAccountPassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      setLoading(true);
      setError(null);
      setCloneError(null);

      const [userResult, cloneResult] = await Promise.allSettled([
        getCurrentUser(),
        getMyClone(),
      ]);

      if (!active) return;

      if (userResult.status === "fulfilled") {
        const user = userResult.value;
        setProfile({
          displayName: user.displayName ?? "",
          username: user.username ?? "",
          bio: user.bio ?? "",
          email: user.email ?? "",
          avatarUrl: user.avatarUrl ?? "",
        });
      } else {
        setError(
          userResult.reason instanceof Error
            ? userResult.reason.message
            : "Could not load your profile.",
        );
      }

      if (cloneResult.status === "fulfilled") {
        const clone = cloneResult.value;
        setCloneName(clone.name);
        setAvatarConfig(normalizeCloneAvatarConfig(clone.avatarConfig));
      } else {
        setCloneError(
          cloneResult.reason instanceof Error
            ? cloneResult.reason.message
            : "Could not load your Clone settings.",
        );
      }

      setLoading(false);
    }

    void loadSettings();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function handleSaveProfile() {
    if (!profile || saving) return;

    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const updated = await updateProfile({
        displayName: profile.displayName,
        username: profile.username,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
      });

      setProfile({
        displayName: updated.displayName ?? "",
        username: updated.username ?? "",
        bio: updated.bio ?? "",
        email: updated.email ?? "",
        avatarUrl: updated.avatarUrl ?? "",
      });
      replaceUser(updated);
      setSaved(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (!accountPassword || deletingAccount) return;
    if (
      !window.confirm(
        "Permanently delete your Copy Cat account and its data? This cannot be undone.",
      )
    ) {
      return;
    }

    setDeletingAccount(true);
    setError(null);
    try {
      await deleteAccount(accountPassword);
      clearSession();
      router.replace("/sign-in");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete your account.",
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleAvatarSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || avatarBusy) return;

    setAvatarBusy(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await uploadProfileAvatar(await prepareAvatar(file));
      setProfile((current) =>
        current ? { ...current, avatarUrl: updated.avatarUrl ?? "" } : current,
      );
      replaceUser(updated);
      setSaved(true);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload your profile picture.",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleRemoveAvatar() {
    if (
      avatarBusy ||
      !window.confirm("Remove your profile picture? This cannot be undone.")
    ) {
      return;
    }

    setAvatarBusy(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await removeProfileAvatar();
      setProfile((current) =>
        current ? { ...current, avatarUrl: "" } : current,
      );
      replaceUser(updated);
      setSaved(true);
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Could not remove your profile picture.",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleSaveClone() {
    if (saving || cloneError) return;

    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const updated = await updateClone({ name: cloneName });
      setCloneName(updated.name);
      setSaved(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save Clone settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAvatar(config: CloneAvatarConfig) {
    if (cloneError) throw new Error(cloneError);

    try {
      const updated = await updateCloneAvatar(config);
      if (!updated.avatarConfig) {
        throw new Error("The server did not confirm the saved Clone avatar.");
      }
      const savedConfig = normalizeCloneAvatarConfig(updated.avatarConfig);
      setAvatarConfig(savedConfig);
      setCloneError(null);
      return savedConfig;
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Could not save Clone appearance.";
      setError(message);
      throw saveError;
    }
  }

  async function handleResetAvatar() {
    if (cloneError) throw new Error(cloneError);

    try {
      const updated = await resetCloneAvatar();
      const resetConfig = normalizeCloneAvatarConfig(updated.avatarConfig);
      setAvatarConfig(resetConfig);
      setCloneError(null);
      return resetConfig;
    } catch (resetError) {
      const message =
        resetError instanceof Error
          ? resetError.message
          : "Could not reset Clone appearance.";
      setError(message);
      throw resetError;
    }
  }

  return (
    <main className="mx-auto w-full max-w-[800px] px-3 py-4 sm:px-6 sm:py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-[13px] text-white/40">
          Update information saved to your Copy Cat account.
        </p>
      </header>

      {loading ? (
        <p className="py-10 text-center text-sm text-white/40">Loading settings...</p>
      ) : error && !profile ? (
        <div className="rounded-xl border border-red-400/20 bg-red-400/[0.05] p-5 text-center">
          <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>
          <button
            onClick={() => setReloadKey((value) => value + 1)}
            className="rounded-lg border border-white/[0.1] px-4 py-2 text-sm text-white/70 hover:bg-white/[0.05]"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
          <nav className="flex w-full shrink-0 gap-1 overflow-x-auto sm:w-36 sm:flex-col sm:space-y-1">
            {TABS.map((item) => (
              <button
                key={item}
                onClick={() => {
                  setTab(item);
                  setSaved(false);
                  setError(null);
                }}
                className={cn(
                  "w-full rounded-[9px] px-3 py-2.5 text-left text-[13px] font-medium transition-all",
                  tab === item
                    ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                    : "text-white/45 hover:bg-white/[0.04] hover:text-white/80",
                )}
              >
                {item === "Profile" ? "👤" : "🐱"} {item}
              </button>
            ))}
            <Link
              href="/notifications"
              className="block rounded-[9px] px-3 py-2.5 text-[13px] font-medium text-white/45 transition-all hover:bg-white/[0.04] hover:text-white/80"
            >
              🔔 Notifications
            </Link>
          </nav>

          <section className="min-w-0 flex-1 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-6">
            {error && (
              <p role="alert" className="mb-4 text-[12px] text-red-400">{error}</p>
            )}
            {saved && (
              <p role="status" className="mb-4 text-[12px] text-emerald-400">
                Changes saved.
              </p>
            )}

            {tab === "Profile" && profile && (
              <div className="space-y-5">
                <h2 className="text-[15px] font-bold text-white">Profile</h2>
                <div className="flex flex-wrap items-center gap-4">
                  <Avatar
                    name={profile.displayName || profile.username}
                    src={profile.avatarUrl || undefined}
                    size="lg"
                  />
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => void handleAvatarSelection(event)}
                      className="sr-only"
                      aria-label="Choose profile picture"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={avatarBusy}
                        onClick={() => avatarInputRef.current?.click()}
                        className="rounded-lg border border-white/[0.1] px-3 py-2 text-[12px] font-medium text-white/75 hover:bg-white/[0.05] disabled:opacity-50"
                      >
                        {avatarBusy ? "Saving picture..." : "Choose picture"}
                      </button>
                      {profile.avatarUrl && (
                        <button
                          type="button"
                          disabled={avatarBusy}
                          onClick={() => void handleRemoveAvatar()}
                          className="rounded-lg border border-white/[0.1] px-3 py-2 text-[12px] text-white/50 hover:bg-white/[0.05] disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] text-white/40">
                      JPEG, PNG, or WebP. Images are resized before upload.
                    </p>
                  </div>
                </div>

                <ProfileField
                  label="Display name"
                  value={profile.displayName}
                  onChange={(value) => setProfile((current) => current && { ...current, displayName: value })}
                />
                <ProfileField
                  label="Username"
                  value={profile.username}
                  onChange={(value) => setProfile((current) => current && { ...current, username: value })}
                />
                <ProfileField
                  label="Avatar URL"
                  value={profile.avatarUrl}
                  onChange={(value) => setProfile((current) => current && { ...current, avatarUrl: value })}
                />
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-white/50">Email</label>
                  <input
                    value={profile.email}
                    readOnly
                    className="w-full rounded-[9px] border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-[13px] text-white/40 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-white/50">Bio</label>
                  <textarea
                    value={profile.bio}
                    maxLength={160}
                    onChange={(event) =>
                      setProfile((current) =>
                        current ? { ...current, bio: event.target.value } : current,
                      )
                    }
                    rows={3}
                    className="w-full resize-none rounded-[9px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-[13px] text-white outline-none focus:border-[#4f9fff]/40"
                  />
                  <p className="mt-1 text-right text-[11px] text-white/25">{profile.bio.length}/160</p>
                </div>
                <SaveButton
                  busy={saving || avatarBusy}
                  onClick={() => void handleSaveProfile()}
                >
                  Save profile
                </SaveButton>

                <section className="space-y-3 rounded-xl border border-red-400/20 bg-red-400/[0.04] p-4">
                  <div>
                    <h3 className="text-[13px] font-semibold text-red-300">
                      Delete account
                    </h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-white/45">
                      Permanently removes your account and data, and signs out
                      all devices. Enter your password to continue.
                    </p>
                  </div>
                  <label className="block">
                    <span className="mb-1.5 block text-[12px] font-medium text-white/50">
                      Current password
                    </span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={accountPassword}
                      onChange={(event) => setAccountPassword(event.target.value)}
                      className="w-full rounded-[9px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-[13px] text-white outline-none focus:border-red-400/40"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAccount()}
                    disabled={!accountPassword || deletingAccount}
                    className="min-h-11 rounded-[9px] border border-red-400/30 px-4 py-2 text-[13px] font-semibold text-red-300 transition-colors hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {deletingAccount ? "Deleting account..." : "Delete my account"}
                  </button>
                </section>
              </div>
            )}

            {tab === "Clone" && (
              cloneError ? (
                <div>
                  <h2 className="mb-2 text-[15px] font-bold text-white">Clone</h2>
                  <p role="alert" className="mb-3 text-[12px] text-red-400">{cloneError}</p>
                  <button
                    onClick={() => setReloadKey((value) => value + 1)}
                    className="rounded-lg border border-white/[0.1] px-4 py-2 text-[12px] text-white/70 hover:bg-white/[0.05]"
                  >
                    Reload Clone
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <h2 className="text-[15px] font-bold text-white">Clone</h2>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-medium text-white/50">Clone name</label>
                    <input
                      value={cloneName}
                      onChange={(event) => setCloneName(event.target.value)}
                      className="w-full rounded-[9px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-[13px] text-white outline-none focus:border-[#4f9fff]/40"
                    />
                  </div>
                  <div className="min-w-0 rounded-2xl border border-[#4f9fff]/15 bg-[#4f9fff]/[0.03] p-3 sm:p-5">
                    <div className="mb-5 flex items-center gap-3">
                      <div className="h-10 w-10 overflow-hidden rounded-xl border border-white/[0.1]">
                        <CloneAvatarSVG config={avatarConfig} size={40} />
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-white">Clone appearance</p>
                        <p className="text-[11px] text-white/40">Customize {cloneName || "your Clone"}.</p>
                      </div>
                    </div>
                    <CloneAvatarBuilder
                      initialConfig={avatarConfig}
                      cloneName={cloneName}
                      onSave={handleSaveAvatar}
                      onReset={handleResetAvatar}
                    />
                  </div>
                  <SaveButton busy={saving} onClick={() => void handleSaveClone()}>
                    Save Clone name
                  </SaveButton>
                </div>
              )
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function ProfileField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[12px] font-medium text-white/50">{label}</label>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-[9px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-[13px] text-white outline-none focus:border-[#4f9fff]/40"
      />
    </div>
  );
}

function SaveButton({
  busy,
  onClick,
  children,
}: {
  busy: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] px-6 py-2.5 text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busy ? "Saving..." : children}
    </button>
  );
}
