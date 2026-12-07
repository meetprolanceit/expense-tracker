"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Home, LogIn, LogOut, MapPin, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, Dialog, EmptyState, Input, Label, Skeleton } from "@/components/ui";
import { BudgetBar } from "@/components/dashboard/budget-bar";
import { useCurrentUser } from "@/components/current-user";
import { api } from "@/lib/client/api";
import type { ProjectListItem } from "@/lib/client/types";
import { formatMoney, toPaise } from "@/lib/money";
import { signOutAndClear } from "@/lib/client/signout";
import { useSync } from "@/components/sync-manager";

export default function ProjectsPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const qc = useQueryClient();
  const { pending } = useSync();
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api<ProjectListItem[]>("/api/projects"),
  });

  const create = useMutation({
    mutationFn: (body: unknown) => api<{ _id: string }>("/api/projects", { method: "POST", json: body }),
    onSuccess: (p) => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      router.push(`/p/${p._id}/dashboard`);
    },
    onError: (e) => toast.error(e.message),
  });

  const join = useMutation({
    mutationFn: (code: string) => api<{ projectId: string; added: boolean }>("/api/join", { method: "POST", json: { code } }),
    onSuccess: (r) => {
      toast.success(r.added ? "You joined the project as a viewer" : "You are already a member");
      qc.invalidateQueries({ queryKey: ["projects"] });
      router.push(`/p/${r.projectId}/dashboard`);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <main className="mx-auto max-w-3xl p-4 pb-16">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Namaste, {user.name.split(" ")[0] || "there"}</p>
          <h1 className="text-2xl font-semibold">Your houses</h1>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Log out"
          onClick={() => {
            if (pending.length && !confirm(`${pending.length} offline expense(s) are not synced yet and will be lost. Log out anyway?`)) return;
            signOutAndClear();
          }}
        >
          <LogOut className="h-5 w-5" />
        </Button>
      </header>

      <div className="mb-6 flex gap-2">
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-5 w-5" /> New house
        </Button>
        <Button variant="outline" onClick={() => setJoining(true)}>
          <LogIn className="h-5 w-5" /> Join with code
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      )}
      {error && <p className="text-destructive">{error.message}</p>}
      {data && data.length === 0 && (
        <EmptyState icon={<Home className="h-10 w-10" />} title="No houses yet">
          Create your first house project, or join your family&apos;s project with its code.
        </EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.map((p) => (
          <Link key={p._id} href={`/p/${p._id}/dashboard`}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <div className="mb-1 flex items-start justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                <Badge tone={p.role === "owner" ? "primary" : "default"} className="capitalize">
                  {p.role}
                </Badge>
              </div>
              <div className="mb-4 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                {p.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {p.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {p.memberCount}
                </span>
              </div>
              <p className="tabular text-2xl font-semibold">{formatMoney(p.spent, p.currency)}</p>
              <p className="mb-3 text-sm text-muted-foreground">
                spent · {p.expenseCount} expense{p.expenseCount === 1 ? "" : "s"}
              </p>
              {p.totalBudget > 0 && <BudgetBar spent={p.spent} budget={p.totalBudget} compact />}
            </Card>
          </Link>
        ))}
      </div>

      <Dialog open={creating} onClose={() => setCreating(false)} title="New house project">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const budget = String(fd.get("budget") || "0");
            const totalBudget = toPaise(budget || "0");
            if (Number.isNaN(totalBudget)) return toast.error("Enter a valid budget");
            create.mutate({
              name: fd.get("name"),
              location: fd.get("location"),
              startDate: fd.get("startDate") || null,
              totalBudget,
            });
          }}
        >
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" placeholder="e.g. Our new home" required autoFocus />
          </div>
          <div>
            <Label htmlFor="location">Location</Label>
            <Input id="location" name="location" placeholder="City or area" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="startDate">Start date</Label>
              <Input id="startDate" name="startDate" type="date" />
            </div>
            <div>
              <Label htmlFor="budget">Total budget (₹)</Label>
              <Input id="budget" name="budget" inputMode="decimal" placeholder="25,00,000" />
            </div>
          </div>
          <Button type="submit" className="w-full" loading={create.isPending}>
            Create project
          </Button>
        </form>
      </Dialog>

      <Dialog open={joining} onClose={() => setJoining(false)} title="Join a house project">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            join.mutate(String(new FormData(e.currentTarget).get("code") ?? ""));
          }}
        >
          <p className="text-sm text-muted-foreground">
            Ask the project owner for the code from Settings. You join as a viewer; the owner can make you an editor.
          </p>
          <Input name="code" placeholder="e.g. 7KQ2MXRP" className="text-center font-mono text-lg uppercase tracking-widest" required autoFocus />
          <Button type="submit" className="w-full" loading={join.isPending}>
            Join
          </Button>
        </form>
      </Dialog>
    </main>
  );
}
