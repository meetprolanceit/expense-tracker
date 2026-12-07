"use client";

import { use } from "react";
import { ExpenseForm } from "@/components/expense/expense-form";
import { useProject } from "@/lib/client/hooks";
import { EmptyState, Skeleton } from "@/components/ui";

export default function NewExpensePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const { data, can } = useProject(projectId);
  if (!data) return <Skeleton className="h-96" />;
  if (!can("createExpense")) return <EmptyState title="View only">Your role in this project can view expenses but not add them.</EmptyState>;
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold">Add expense</h1>
      <ExpenseForm projectId={projectId} />
    </div>
  );
}
