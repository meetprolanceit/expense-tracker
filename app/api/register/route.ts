import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { fail, handler, json, readJson } from "@/lib/api";
import { rateLimit } from "@/lib/rateLimit";
import { registerSchema } from "@/lib/validations/project";
import { User } from "@/models/User";

export const POST = handler(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`register:${ip}`, 10, 60 * 60_000).ok) fail(429, "Too many sign-ups from this network, try later");

  const data = registerSchema.parse(await readJson(req));
  await connectDB();
  const email = data.email.toLowerCase();
  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing?.passwordHash) fail(409, "An account with this email already exists");

  const passwordHash = await bcrypt.hash(data.password, 12);
  if (existing) {
    // The account was created through Google: add a password to it.
    existing.passwordHash = passwordHash;
    await existing.save();
  } else {
    await User.create({ name: data.name, email, passwordHash });
  }
  return json({ ok: true }, { status: 201 });
});
