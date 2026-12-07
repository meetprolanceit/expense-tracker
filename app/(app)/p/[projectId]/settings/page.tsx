"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Copy, Download, LogOut, Monitor, Moon, RefreshCw, Share2, Sun, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, CardTitle, Chips, Input, Label, Select, Skeleton } from "@/components/ui";
import { useProject } from "@/lib/client/hooks";
import { api } from "@/lib/client/api";
import { useCurrentUser } from "@/components/current-user";
import { useSync } from "@/components/sync-manager";
import { signOutAndClear } from "@/lib/client/signout";

async function share(text: string, url?: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title: "Join our house expense tracker", text, url });
      return;
    } catch {
      /* cancelled */
    }
  }
  await navigator.clipboard.writeText(url ?? text);
  toast.success("Copied to clipboard");
}

function InstallButton() {
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const check = () => setAvailable(Boolean((window as unknown as { __installPrompt?: Event }).__installPrompt));
    check();
    window.addEventListener("install-available", check);
    return () => window.removeEventListener("install-available", check);
  }, []);
  if (installed) return <p className="text-sm text-muted-foreground">The app is installed on this device.</p>;
  if (!available)
    return (
      <p className="text-sm text-muted-foreground">
        To install: on iPhone, tap Share → &quot;Add to Home Screen&quot;. On Android Chrome, use the menu → &quot;Install app&quot;.
      </p>
    );
  return (
    <Button
      variant="outline"
      onClick={async () => {
        const p = (window as unknown as { __installPrompt?: Event & { prompt: () => Promise<void> } }).__installPrompt;
        await p?.prompt();
        setAvailable(false);
      }}
    >
      <Download className="h-4 w-4" /> Install app
    </Button>
  );
}

export default function SettingsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const me = useCurrentUser();
  const { pending } = useSync();
  const { theme, setTheme } = useTheme();
  const { data: bundle, can } = useProject(projectId);
  const isOwner = can("manageMembers");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">("editor");
  const [inviteEmail, setInviteEmail] = useState("");
  const [newCat, setNewCat] = useState({ name: "", color: "#0ea5e9" });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["project", projectId] });
  const onError = (e: Error) => toast.error(e.message);

  const invites = useQuery({
    queryKey: ["invites", projectId],
    queryFn: () => api<{ _id: string; email: string; role: string; link: string; expiresAt: string }[]>(`/api/projects/${projectId}/invite`),
    enabled: isOwner,
  });

  const updateProject = useMutation({
    mutationFn: (body: unknown) => api(`/api/projects/${projectId}`, { method: "PATCH", json: body }),
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Saved");
    },
    onError,
  });
  const createInvite = useMutation({
    mutationFn: () => api<{ link: string }>(`/api/projects/${projectId}/invite`, { method: "POST", json: { role: inviteRole, email: inviteEmail } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["invites", projectId] });
      setInviteEmail("");
      share(`You're invited to track our house expenses on ${bundle?.project.name}`, r.link);
    },
    onError,
  });
  const regenCode = useMutation({
    mutationFn: () => api(`/api/projects/${projectId}/invite`, { method: "PUT" }),
    onSuccess: () => {
      invalidate();
      toast.success("New code created. The old code no longer works.");
    },
    onError,
  });
  const changeRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) => api(`/api/projects/${projectId}/members/${userId}`, { method: "PATCH", json: { role } }),
    onSuccess: invalidate,
    onError,
  });
  const removeMember = useMutation({
    mutationFn: (userId: string) => api(`/api/projects/${projectId}/members/${userId}`, { method: "DELETE" }),
    onSuccess: (_, userId) => {
      if (userId === me.id) {
        qc.invalidateQueries({ queryKey: ["projects"] });
        router.replace("/projects");
      } else invalidate();
    },
    onError,
  });
  const addCategory = useMutation({
    mutationFn: () => api(`/api/projects/${projectId}/categories`, { method: "POST", json: newCat }),
    onSuccess: () => {
      invalidate();
      setNewCat({ name: "", color: "#0ea5e9" });
    },
    onError,
  });
  const deleteCategory = useMutation({
    mutationFn: (categoryId: string) => api(`/api/projects/${projectId}/categories?categoryId=${categoryId}`, { method: "DELETE" }),
    onSuccess: invalidate,
    onError,
  });
  const deleteProject = useMutation({
    mutationFn: () => api(`/api/projects/${projectId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      router.replace("/projects");
      toast.success("Project deleted");
    },
    onError,
  });

  if (!bundle) return <Skeleton className="h-96" />;
  const p = bundle.project;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Card>
        <CardTitle>House details</CardTitle>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            updateProject.mutate({ name: fd.get("name"), location: fd.get("location"), startDate: fd.get("startDate") || null, currency: fd.get("currency") });
          }}
        >
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" defaultValue={p.name} disabled={!isOwner} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="location">Location</Label>
              <Input id="location" name="location" defaultValue={p.location} disabled={!isOwner} />
            </div>
            <div>
              <Label htmlFor="startDate">Start date</Label>
              <Input id="startDate" name="startDate" type="date" defaultValue={p.startDate?.slice(0, 10)} disabled={!isOwner} />
            </div>
          </div>
          <div>
            <Label htmlFor="currency">Currency</Label>
            <Select id="currency" name="currency" defaultValue={p.currency} disabled={!isOwner}>
              <option value="INR">INR — Indian Rupee (₹)</option>
              <option value="USD">USD — US Dollar</option>
              <option value="AED">AED — UAE Dirham</option>
              <option value="GBP">GBP — British Pound</option>
            </Select>
          </div>
          {isOwner && (
            <Button type="submit" loading={updateProject.isPending}>
              Save details
            </Button>
          )}
        </form>
      </Card>

      <Card>
        <CardTitle>Members</CardTitle>
        <ul className="divide-y">
          {bundle.members.map((m) => (
            <li key={m.userId} className="flex items-center gap-3 py-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary">
                {m.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {m.name} {m.userId === me.id && <span className="text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-sm text-muted-foreground">{m.email}</p>
              </div>
              {isOwner && m.userId !== me.id ? (
                <>
                  <Select
                    value={m.role}
                    onChange={(e) => changeRole.mutate({ userId: m.userId, role: e.target.value })}
                    className="h-9 w-28 text-sm"
                    aria-label={`Role of ${m.name}`}
                  >
                    <option value="owner">Owner</option>
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${m.name}`}
                    onClick={() => confirm(`Remove ${m.name} from this project?`) && removeMember.mutate(m.userId)}
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Badge tone={m.role === "owner" ? "primary" : "default"} className="capitalize">
                  {m.role}
                </Badge>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Owner: everything. Editor: add expenses and edit their own. Viewer: view only.
        </p>
      </Card>

      {isOwner && (
        <Card>
          <CardTitle>Invite family</CardTitle>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Input type="email" placeholder="Email (optional: limits who can use the link)" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
              <Chips
                options={[
                  { value: "editor", label: "Editor" },
                  { value: "viewer", label: "Viewer" },
                ]}
                value={inviteRole}
                onChange={setInviteRole}
              />
            </div>
            <Button onClick={() => createInvite.mutate()} loading={createInvite.isPending}>
              <Share2 className="h-4 w-4" /> Create & share invite link
            </Button>
            <p className="text-xs text-muted-foreground">Links work once and expire in 7 days. Share them on WhatsApp, SMS or email.</p>
            {invites.data && invites.data.length > 0 && (
              <ul className="space-y-1 text-sm">
                {invites.data.map((i) => (
                  <li key={i._id} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
                    <span className="truncate">
                      {i.email || "Anyone with the link"} · <span className="capitalize">{i.role}</span>
                    </span>
                    <button onClick={() => share("Join our house expense tracker", i.link)} className="shrink-0 text-primary" aria-label="Copy link">
                      <Copy className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t pt-3">
              <Label>Project code</Label>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded-xl bg-muted px-3 py-2 text-center font-mono text-lg tracking-widest">{p.inviteCode}</code>
                <Button variant="outline" size="icon" aria-label="Copy code" onClick={() => share(`Join our house project with code ${p.inviteCode}`)}>
                  <Copy className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" aria-label="New code" onClick={() => confirm("Create a new code? The old one will stop working.") && regenCode.mutate()}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Anyone with this code joins as a Viewer from &quot;Join with code&quot;.</p>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <CardTitle>Categories</CardTitle>
        <div className="flex flex-wrap gap-2">
          {bundle.categories.map((c) => (
            <span key={c._id} className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
              {c.name}
              {!c.isDefault && isOwner && (
                <button onClick={() => confirm(`Delete category "${c.name}"?`) && deleteCategory.mutate(c._id)} aria-label={`Delete ${c.name}`}>
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </button>
              )}
            </span>
          ))}
        </div>
        {isOwner && (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newCat.name.trim()) addCategory.mutate();
            }}
          >
            <input type="color" value={newCat.color} onChange={(e) => setNewCat((c) => ({ ...c, color: e.target.value }))} className="h-11 w-11 shrink-0 rounded-xl border bg-card p-1" aria-label="Colour" />
            <Input placeholder="New category, e.g. Borewell" value={newCat.name} onChange={(e) => setNewCat((c) => ({ ...c, name: e.target.value }))} />
            <Button type="submit" variant="outline" loading={addCategory.isPending}>
              Add
            </Button>
          </form>
        )}
      </Card>

      <Card>
        <CardTitle>App</CardTitle>
        <div className="space-y-4">
          <div>
            <Label>Theme</Label>
            <div className="flex gap-2">
              {[
                { v: "light", label: "Light", Icon: Sun },
                { v: "dark", label: "Dark", Icon: Moon },
                { v: "system", label: "System", Icon: Monitor },
              ].map(({ v, label, Icon }) => (
                <Button key={v} variant={theme === v ? "primary" : "outline"} size="sm" onClick={() => setTheme(v)}>
                  <Icon className="h-4 w-4" /> {label}
                </Button>
              ))}
            </div>
          </div>
          <InstallButton />
          <Button
            variant="outline"
            onClick={() => {
              if (pending.length && !confirm(`${pending.length} offline expense(s) are not synced yet and will be lost. Log out anyway?`)) return;
              signOutAndClear();
            }}
          >
            <LogOut className="h-4 w-4" /> Log out ({me.email})
          </Button>
        </div>
      </Card>

      <Card className="border-destructive/40">
        <CardTitle>Danger zone</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => confirm("Leave this project? You will lose access.") && removeMember.mutate(me.id)}>
            Leave project
          </Button>
          {can("deleteProject") && (
            <Button
              variant="destructive"
              onClick={() => {
                const typed = prompt(`This permanently deletes "${p.name}" and all its expenses, vendors and history.\n\nDownload an Excel export first from Reports.\n\nType the project name to confirm:`);
                if (typed === p.name) deleteProject.mutate();
                else if (typed !== null) toast.error("Name did not match. Nothing was deleted.");
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete project
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
