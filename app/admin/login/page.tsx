import { LoginForm } from "./LoginForm";

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold tracking-tight text-espresso">Moderator login</h1>
      <p className="mt-1 mb-5 text-ink-soft">For the AraTalk moderator only.</p>
      <LoginForm />
    </div>
  );
}
