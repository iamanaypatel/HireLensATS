import type { Metadata } from "next";
import { SidebarShell } from "@/components/shared/Sidebar";
import { requireRoleProfile } from "@/lib/auth/get-current-profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Candidate Workspace",
    template: "%s | Candidate · HireLens ATS",
  },
};

export default async function CandidateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRoleProfile("candidate");

  return (
    <SidebarShell role="candidate" user={user}>
      {children}
    </SidebarShell>
  );
}
