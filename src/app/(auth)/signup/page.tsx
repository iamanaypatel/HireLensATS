import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/SignupForm";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Sign up for HireLens ATS as a Candidate or Recruiter with isolated workspace access.",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[560px] w-full rounded-xl" />}>
      <SignupForm />
    </Suspense>
  );
}
