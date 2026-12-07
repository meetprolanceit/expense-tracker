"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Home } from "lucide-react";
import { Button, Spinner } from "@/components/ui";
import { api } from "@/lib/client/api";

type Info = {
  projectId: string;
  projectName: string;
  role: string;
  invitedBy: string | null;
  expired: boolean;
  accepted: boolean;
  alreadyMember: boolean;
  emailMismatch: boolean;
};

export function AcceptInvite({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const { data, error, isLoading } = useQuery({ queryKey: ["invite", token], queryFn: () => api<Info>(`/api/invite/${token}`) });
  const accept = useMutation({
    mutationFn: () => api<{ projectId: string }>(`/api/invite/${token}/accept`, { method: "POST" }),
    onSuccess: (r) => router.replace(`/p/${r.projectId}/dashboard`),
  });

  if (isLoading) return <Spinner className="mx-auto" />;
  if (error || !data)
    return (
      <>
        <p className="mb-4 font-medium">{error?.message ?? "Invite not found"}</p>
        <Link href="/projects" className="text-primary">Go to my projects</Link>
      </>
    );

  if (data.alreadyMember)
    return (
      <>
        <p className="mb-4">You are already a member of <b>{data.projectName}</b>.</p>
        <Button onClick={() => router.replace(`/p/${data.projectId}/dashboard`)}>Open project</Button>
      </>
    );

  const problem = data.expired
    ? "This invite has expired. Ask for a new link."
    : data.accepted
      ? "This invite has already been used. Ask for a new link."
      : data.emailMismatch
        ? `This invite is for a different email. You are logged in as ${email}.`
        : null;

  return (
    <>
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Home className="h-6 w-6" />
      </div>
      <p className="text-sm text-muted-foreground">{data.invitedBy ? `${data.invitedBy} invited you to` : "You are invited to"}</p>
      <h1 className="mb-1 text-xl font-semibold">{data.projectName}</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        as <span className="capitalize">{data.role}</span>
      </p>
      {problem ? (
        <p className="text-destructive">{problem}</p>
      ) : (
        <Button className="w-full" onClick={() => accept.mutate()} loading={accept.isPending}>
          Accept & join
        </Button>
      )}
      {accept.error && <p className="mt-3 text-sm text-destructive">{accept.error.message}</p>}
    </>
  );
}
