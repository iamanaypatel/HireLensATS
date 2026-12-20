import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { SidebarUser } from "@/components/shared/Sidebar";
import type { UserRole } from "@/types/database";

export async function requireRoleProfile(
  expectedRole: UserRole
): Promise<SidebarUser> {
  if (!isSupabaseConfigured()) {
    redirect("/login?error=supabase_not_configured");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/${expectedRole}/dashboard`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, company_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const fallbackRole: UserRole =
    user.user_metadata?.role === "recruiter" ? "recruiter" : "candidate";
  const resolvedRole: UserRole = profile?.role ?? fallbackRole;

  if (resolvedRole !== expectedRole) {
    redirect(`/${resolvedRole}/dashboard`);
  }

  return {
    id: user.id,
    email: profile?.email ?? user.email ?? "",
    fullName:
      profile?.full_name ??
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null),
    companyName:
      profile?.company_name ??
      (typeof user.user_metadata?.company_name === "string"
        ? user.user_metadata.company_name
        : null),
    avatarUrl: profile?.avatar_url ?? null,
    role: resolvedRole,
  };
}
