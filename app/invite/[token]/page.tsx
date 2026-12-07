import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AcceptInvite } from "./accept";

export const metadata = { title: "Invitation" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-primary-soft to-background p-4">
      <div className="w-full max-w-sm rounded-3xl border bg-card p-6 text-center shadow-sm">
        <AcceptInvite token={token} email={session.user.email ?? ""} />
      </div>
    </main>
  );
}
