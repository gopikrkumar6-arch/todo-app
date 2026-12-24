import { notFound } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { canSendEmail } from "@/server/email";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  if (!canSendEmail) notFound();
  return <AuthForm mode="forgot" />;
}
