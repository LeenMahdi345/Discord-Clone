"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

// "InvalidAccountId" (no account for that email) and "InvalidSecret" (wrong
// password) are both mapped to the same generic message — never reveal which
// one it was, so a caller can't use this to enumerate registered emails.
function friendlySignInError(message: string): string {
  if (/InvalidAccountId|InvalidSecret/i.test(message)) {
    return "Incorrect email or password.";
  }
  return "Could not sign you in. Please try again.";
}

export default function SignInPage() {
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    formData.set("flow", "signIn");
    try {
      await signIn("password", formData);
      router.push("/");
    } catch (err) {
      setError(friendlySignInError(err instanceof Error ? err.message : ""));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#313338] px-4 py-10">
      <div className="w-full max-w-md rounded-lg bg-[#313338] p-8 shadow-2xl ring-1 ring-black/40">
        <h1 className="text-center text-2xl font-bold text-white">Welcome back!</h1>
        <p className="mt-2 text-center text-sm text-gray-400">
          We&apos;re excited to see you again
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-300">
              Email
            </span>
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className="rounded bg-[#1e1f22] px-3 py-2.5 text-sm text-gray-100 outline-none ring-1 ring-black/30 placeholder:text-gray-500 focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-300">
              Password
            </span>
            <input
              name="password"
              type="password"
              required
              placeholder="Enter your password"
              className="rounded bg-[#1e1f22] px-3 py-2.5 text-sm text-gray-100 outline-none ring-1 ring-black/30 placeholder:text-gray-500 focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          {error && (
            <p className="rounded bg-red-950/50 px-3 py-2 text-sm text-red-400" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 rounded bg-indigo-600 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Signing in…" : "Log In"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-400">
          Need an account?{" "}
          <Link href="/sign-up" className="text-indigo-400 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
