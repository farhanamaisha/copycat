"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  removePushSubscription,
  savePushSubscription,
  type BrowserPushSubscription,
} from "@/services/api/notifications.api";

function decodeApplicationServerKey(value: string): ArrayBuffer {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const bytes = window.atob(base64);
  const buffer = new ArrayBuffer(bytes.length);
  const output = new Uint8Array(buffer);

  for (let index = 0; index < bytes.length; index += 1) {
    output[index] = bytes.charCodeAt(index);
  }

  return buffer;
}

export default function PushSubscriptionControl() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const supported = useSyncExternalStore(
    () => () => {},
    () =>
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window &&
      Boolean(publicKey),
    () => false,
  );
  const [subscription, setSubscription] =
    useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported) return;

    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then(setSubscription)
      .catch((loadError: unknown) => {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not check push notification settings.",
        );
      });
  }, [supported]);

  async function toggleSubscription() {
    if (!publicKey || busy) return;

    setBusy(true);
    setError(null);

    try {
      if (subscription) {
        await removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
        setSubscription(null);
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Allow notifications in your browser to subscribe.");
      }

      const registration = await navigator.serviceWorker.ready;
      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(publicKey),
      });

      try {
        const serialized = created.toJSON();
        if (
          !serialized.endpoint ||
          !serialized.keys?.p256dh ||
          !serialized.keys.auth
        ) {
          throw new Error("The browser returned an incomplete push subscription.");
        }

        const payload: BrowserPushSubscription = {
          endpoint: serialized.endpoint,
          keys: {
            p256dh: serialized.keys.p256dh,
            auth: serialized.keys.auth,
          },
        };
        await savePushSubscription(payload);
      } catch (saveError) {
        await created.unsubscribe();
        throw saveError;
      }

      setSubscription(created);
    } catch (toggleError) {
      setError(
        toggleError instanceof Error
          ? toggleError.message
          : "Could not update push notification settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3">
      <div>
        <p className="text-[13px] font-medium text-white/80">
          Push notifications
        </p>
        <p className="mt-1 text-[11px] text-white/40">
          {supported
            ? subscription
              ? "Get alerts when you are away from Copy Cat."
              : "Enable browser alerts for new activity."
            : "Push notifications are unavailable or not configured for this browser."}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-[11px] text-red-400">
            {error}
          </p>
        )}
      </div>
      {supported && (
        <button
          type="button"
          onClick={toggleSubscription}
          disabled={busy}
          className="rounded-lg border border-[#4f9fff]/25 bg-[#4f9fff]/10 px-3 py-2 text-[12px] font-medium text-[#79b5ff] transition hover:bg-[#4f9fff]/20 disabled:opacity-50"
        >
          {busy ? "Updating…" : subscription ? "Turn off" : "Turn on"}
        </button>
      )}
    </section>
  );
}
