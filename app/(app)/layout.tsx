import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CurrentUserProvider } from "@/components/current-user";
import { SyncManager } from "@/components/sync-manager";
import { RegisterSW } from "@/components/layout/register-sw";

/** Everything under (app) requires login. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = {
    id: session.user.id,
    name: session.user.name ?? "",
    email: session.user.email ?? "",
    image: session.user.image ?? null,
  };
  return (
    <CurrentUserProvider user={user}>
      <SyncManager>
        <RegisterSW />
        {children}
      </SyncManager>
    </CurrentUserProvider>
  );
}
