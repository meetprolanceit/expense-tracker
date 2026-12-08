"use client";

import { use } from "react";
import { IncomeForm } from "@/components/income/income-form";
import { useProject } from "@/lib/client/hooks";
import { EmptyState, Skeleton } from "@/components/ui";

export default function NewIncomePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const { data, can } = useProject(projectId);
  if (!data) return <Skeleton className="h-96" />;
  if (!can("createIncome")) return <EmptyState title="View only">Your role in this project can view money received but not add it.</EmptyState>;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold">Add money received</h1>
      <IncomeForm projectId={projectId} />
    </div>
  );
}
