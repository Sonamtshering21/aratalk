import { PageHeading } from "@/components/PageHeading";
import { LoginForm } from "./LoginForm";

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-sm">
      <PageHeading eyebrow="Moderation" title="Moderator login">
        <p>For the AraTalk moderator only.</p>
      </PageHeading>
      <LoginForm />
    </div>
  );
}
