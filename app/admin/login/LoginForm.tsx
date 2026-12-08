"use client";

import { useActionState } from "react";
import { adminLogin, type LoginState } from "../actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(adminLogin, {});
  return (
    <form action={formAction} className="space-y-4 rounded-card border border-line bg-card p-5 shadow-card">
      <div>
        <label htmlFor="admin-password" className="mb-1.5 block font-semibold text-navy">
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
          className="min-h-12 w-full rounded-lg border border-line bg-card px-4 text-base text-ink transition focus:border-primary focus:outline-none"
        />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="btn-stack min-h-12 w-full rounded-lg bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? "Checking…" : "Log in"}
      </button>
    </form>
  );
}
