import { AuthForm } from "@/components/auth-form";
import { canSendEmail } from "@/server/email";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return <AuthForm mode="sign-in" canReset={canSendEmail} />;
}
