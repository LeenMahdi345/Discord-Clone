"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AvatarUpload } from "@/components/ui/AvatarUpload";

// Doesn't distinguish exactly which rule failed beyond what's useful to show —
// Convex Auth's own messages ("Account ... already exists", "Invalid password")
// are stable strings from @convex-dev/auth, not free text, so matching on them
// is safe.
function friendlySignUpError(message: string): string {
  if (/already exists/i.test(message)) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (/InvalidDisplayName/i.test(message)) {
    return "Please enter a display name.";
  }
  if (/Invalid password/i.test(message)) {
    return "Password must be at least 8 characters.";
  }
  return "Could not create your account. Check your details and try again.";
}

export default function SignUpPage() {
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    formData.set("flow", "signUp");
    if (avatarUrl) {
      formData.set("avatarUrl", avatarUrl);
    }
    try {
      await signIn("password", formData);
      router.push("/");
    } catch (err) {
      setError(friendlySignUpError(err instanceof Error ? err.message : ""));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#313338] px-4 py-10">
      <div className="w-full max-w-md rounded-lg bg-[#313338] p-8 shadow-2xl ring-1 ring-black/40">
        <h1 className="text-center text-2xl font-bold text-white">Create an account</h1>
        <p className="mt-2 text-center text-sm text-gray-400">
          Join your servers and start chatting
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex justify-center">
            <AvatarUpload
              value={avatarUrl}
              onChange={setAvatarUrl}
              fallbackSeed={email || displayName}
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-300">
              Display name
            </span>
            <input
              name="displayName"
              type="text"
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="How others will see you"
              className="rounded bg-[#1e1f22] px-3 py-2.5 text-sm text-gray-100 outline-none ring-1 ring-black/30 placeholder:text-gray-500 focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-gray-300">
              Email
            </span>
            <input
              name="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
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
              minLength={8}
              placeholder="At least 8 characters"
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
            {submitting ? "Creating account…" : "Continue"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-gray-400">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-indigo-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
