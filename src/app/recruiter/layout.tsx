import type { Metadata } from "next";
import { SidebarShell } from "@/components/shared/Sidebar";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Recruiter Workspace",
    template: "%s | Recruiter · HireLens ATS",
  },
};

export default async function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRoleProfile("recruiter");

  return (
    <SidebarShell role="recruiter" user={user}>
      {children}
    </SidebarShell>
  );
}
