import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { ZodError } from "zod";
import { auth } from "./auth";
import { connectDB } from "./db";
import { can, roleOf, type ProjectAction } from "./permissions";
import { rateLimit } from "./rateLimit";
import type { Role } from "./constants";
import { Project, type ProjectDoc } from "@/models/Project";
import type { HydratedDocument } from "mongoose";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const fail = (status: number, message: string, details?: unknown): never => {
  throw new ApiError(status, message, details);
};

/** Wraps a route handler: turns thrown ApiError / ZodError into JSON responses. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) {
        return NextResponse.json({ error: e.message, details: e.details }, { status: e.status });
      }
      if (e instanceof ZodError) {
        return NextResponse.json(
          { error: e.issues[0]?.message ?? "Invalid input", details: e.issues },
          { status: 400 },
        );
      }
      console.error(e);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

/** Step 1 of every route: the caller must be logged in. */
export async function requireUser() {
  // Open the DB connection while the session is being read, instead of one after the other.
  const [session] = await Promise.all([auth(), connectDB()]);
  if (!session?.user?.id) fail(401, "Please log in");
  return { id: session!.user.id, name: session!.user.name ?? "", email: session!.user.email ?? "" };
}

/**
 * Steps 2 and 3: the caller must be a member of the project, and their role must allow the action.
 * The projectId from the URL is never trusted until membership is checked here.
 */
export async function requireMember(projectId: string, action: ProjectAction = "view") {
  const user = await requireUser();
  if (!isValidObjectId(projectId)) fail(404, "Project not found");
  const project = await Project.findById(projectId);
  if (!project) fail(404, "Project not found");
  const role = roleOf(project!.members as { userId: unknown; role: Role }[], user.id);
  // Non-members get 404, not 403, so project ids cannot be probed.
  if (!role) fail(404, "Project not found");
  if (!can(role, action)) fail(403, "Your role does not allow this");
  return { user, project: project as HydratedDocument<ProjectDoc>, role: role as Role };
}

/** Limits writes per user: 120 per minute is plenty for a family. */
export function limitWrites(userId: string, bucket = "write", limit = 120) {
  const r = rateLimit(`${bucket}:${userId}`, limit, 60_000);
  if (!r.ok) fail(429, `Too many requests, try again in ${r.retryAfter}s`);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return fail(400, "Invalid JSON body");
  }
}

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);
