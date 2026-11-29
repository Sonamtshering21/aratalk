"use client";

import { useActionState } from "react";
import { adminLogin, type LoginState } from "../actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(adminLogin, {});
  return (
    <form action={formAction} className="space-y-4 rounded-card bg-card p-5 shadow-card">
      <div>
        <label htmlFor="admin-password" className="mb-1.5 block font-bold text-espresso">
          Password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          autoCapitalize="off"
          spellCheck={false}
          className="min-h-12 w-full rounded-2xl border border-espresso/15 bg-cream/50 px-4 text-base text-ink transition focus:border-gold focus:bg-card focus:outline-none"
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 w-full rounded-full bg-espresso px-6 font-bold text-cream transition hover:bg-espresso-soft active:scale-95 disabled:opacity-60"
      >
        {pending ? "Checking…" : "Log in"}
      </button>
    </form>
  );
}
