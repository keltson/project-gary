import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export default function Login() {
  const { session } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [devPassword, setDevPassword] = useState("");
  const [devLoading, setDevLoading] = useState(false);
  const [devError, setDevError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithOtp({ email });
    setLoading(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    setSent(true);
  }

  /**
   * Dev-only bypass so local testing doesn't burn Supabase's shared-sender
   * email rate limit on every magic-link attempt. Requires "Confirm email"
   * disabled in the Supabase project's Auth settings — otherwise sign-up
   * still needs a confirmation email. Stripped from production builds
   * because `import.meta.env.DEV` is statically replaced by Vite.
   */
  async function handleDevAuth(e: FormEvent) {
    e.preventDefault();
    setDevLoading(true);
    setDevError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: devPassword,
    });
    if (signInError) {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password: devPassword,
      });
      if (signUpError) {
        setDevError(signUpError.message);
        setDevLoading(false);
        return;
      }
    }
    setDevLoading(false);
  }

  if (session) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 px-4 py-24">
      <div>
        <h1 className="text-xl font-semibold text-zinc-100">MTG Finance</h1>
        <p className="mt-1 text-sm text-zinc-500">Sign in to track your collection's value.</p>
      </div>
      <input
        type="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
      />

      {sent ? (
        <p className="text-sm text-zinc-400">
          Check <span className="font-medium text-zinc-200">{email}</span> for a magic sign-in link.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <button
            type="submit"
            disabled={loading}
            className="rounded bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-50"
          >
            {loading ? "Sending…" : "Send magic link"}
          </button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </form>
      )}

      {import.meta.env.DEV && (
        <div className="mt-2 flex flex-col gap-3 rounded border border-dashed border-amber-500/30 p-3">
          <p className="text-xs text-amber-400">
            Dev only — signs in with a password instead of email, so local testing doesn't hit
            Supabase's magic-link rate limit. Never shipped in production builds.
          </p>
          <form onSubmit={handleDevAuth} className="flex flex-col gap-2">
            <input
              type="password"
              required
              placeholder="dev password"
              value={devPassword}
              onChange={(e) => setDevPassword(e.target.value)}
              className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={devLoading}
              className="rounded border border-zinc-700 px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
            >
              {devLoading ? "Signing in…" : "Dev sign in / sign up"}
            </button>
            {devError && <p className="text-sm text-red-400">{devError}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
