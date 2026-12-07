import { z } from "zod";
import { v2 as cloudinary } from "cloudinary";
import { fail, handler, json, limitWrites, readJson, requireMember } from "@/lib/api";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "@/lib/constants";
import { objectId } from "@/lib/validations/common";

const schema = z.object({
  projectId: objectId,
  type: z.string().refine((t) => ALLOWED_UPLOAD_TYPES.includes(t), "Only images and PDFs can be attached"),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, "Files must be 10 MB or smaller"),
});

/**
 * Returns a signature so the browser uploads a receipt straight to Cloudinary; the file never
 * passes through this server. Only project members who can add expenses get one.
 */
export const POST = handler(async (req: Request) => {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = process.env;
  if (!cloudName || !apiKey || !apiSecret) fail(501, "Receipt uploads are not set up yet (Cloudinary keys missing)");

  const data = schema.parse(await readJson(req));
  const { user } = await requireMember(data.projectId, "createExpense");
  limitWrites(user.id, "upload", 60);

  const timestamp = Math.round(Date.now() / 1000);
  const folder = `house-expenses/${data.projectId}`;
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, apiSecret!);
  return json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    apiKey,
    timestamp,
    folder,
    signature,
  });
});
