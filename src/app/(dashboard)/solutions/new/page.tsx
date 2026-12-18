"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui";
import { SolutionEditor } from "@/features/solutions/editor/SolutionEditor";

function CreateSolutionInner() {
  const searchParams = useSearchParams();
  const assignGroupId = searchParams.get("assignGroup");
  const assignOverviewGroupId = searchParams.get("assignOverview");

  return (
    <SolutionEditor
      mode="create"
      assignGroupId={assignGroupId}
      assignOverviewGroupId={assignOverviewGroupId}
    />
  );
}

/**
 * Create Solution page — UC-SLT-04.
 * Supports ?assignGroup=<groupId> and ?assignOverview=<groupId> from Split-View.
 */
export default function CreateSolutionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <CreateSolutionInner />
    </Suspense>
  );
}
