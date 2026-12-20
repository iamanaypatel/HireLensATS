import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Reset your HireLens ATS password using a 6-digit email OTP.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
