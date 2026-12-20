import { Briefcase, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { UserRole } from "@/types/database";
import { cn } from "@/lib/utils";

interface RoleBadgeProps {
  role: UserRole;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  if (role === "recruiter") {
    return (
      <Badge
        variant="default"
        className={cn(
          "border-indigo-200 bg-indigo-50 text-indigo-700 font-medium",
          className
        )}
      >
        <Briefcase className="h-3 w-3" />
        Recruiter
      </Badge>
    );
  }

  return (
    <Badge
      variant="success"
      className={cn(
        "border-emerald-200 bg-emerald-50 text-emerald-700 font-medium",
        className
      )}
    >
      <UserCheck className="h-3 w-3" />
      Candidate
    </Badge>
  );
}
