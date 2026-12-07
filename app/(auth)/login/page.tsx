import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/lib/auth";
import { LoginForm } from "@/components/auth-forms";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/projects");
  return (
    <Suspense>
      <LoginForm googleEnabled={googleEnabled} />
    </Suspense>
  );
}
