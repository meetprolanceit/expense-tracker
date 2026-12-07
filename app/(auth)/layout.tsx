import { Home } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-primary-soft to-background p-4">
      <div className="mb-6 flex items-center gap-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Home className="h-6 w-6" />
        </div>
        <span className="text-xl font-semibold">House Expenses</span>
      </div>
      <div className="w-full max-w-sm rounded-3xl border bg-card p-6 shadow-sm">{children}</div>
    </main>
  );
}
