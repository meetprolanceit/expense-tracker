import { WifiOff } from "lucide-react";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <WifiOff className="h-10 w-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">You are offline</h1>
      <p className="max-w-xs text-muted-foreground">
        This page has not been opened on this device yet. Pages you opened before still work offline, and
        expenses you add are saved and synced when you are back online.
      </p>
      <a href="/projects" className="mt-2 rounded-xl bg-primary px-4 py-2 font-medium text-primary-foreground">
        Go to my projects
      </a>
    </main>
  );
}
