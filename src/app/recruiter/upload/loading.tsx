import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function RecruiterUploadLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>

      <Card>
        <CardContent className="p-5 space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-10 w-full max-w-md" />
        </CardContent>
      </Card>

      <div className="rounded-2xl border-2 border-dashed border-border bg-card p-12 flex flex-col items-center gap-3">
        <Skeleton className="h-13 w-13 rounded-2xl" />
        <Skeleton className="h-5 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <div className="flex gap-2 mt-2">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-44" />
        </div>
      </div>
    </div>
  );
}
