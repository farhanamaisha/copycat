"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { exchangeSupabaseToken } from "@/services/api/auth.api";
import { getSupabaseClient } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const started = useRef(false);
  const [message, setMessage] = useState("Completing sign-in…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function completeSignIn() {
      try {
        const code = new URLSearchParams(window.location.search).get("code");
        if (!code) {
          throw new Error("The social sign-in link is missing its authorization code.");
        }

        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
        if (!data.session?.access_token) {
          throw new Error("The social sign-in did not return a valid session.");
        }

        await exchangeSupabaseToken(data.session.access_token);
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          console.warn("Could not clear the temporary social sign-in session:", signOutError);
        }

        window.location.replace("/dashboard");
      } catch (error) {
        console.error("Could not complete social sign-in:", error);
        setMessage(
          error instanceof Error ? error.message : "Unable to complete social sign-in.",
        );
        setFailed(true);
      }
    }

    void completeSignIn();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050508] px-6 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.03] p-8 text-center">
        <h1 className="text-2xl font-bold">
          {failed ? "Sign-in failed" : "Signing you in"}
        </h1>
        <p className="mt-3 text-sm text-white/60">{message}</p>
        {failed && (
          <Link
            href="/sign-in"
            className="mt-6 inline-block text-sm font-medium text-[#4f9fff] hover:text-[#7cb4ff]"
          >
            Back to sign in
          </Link>
        )}
      </div>
    </main>
  );
}
