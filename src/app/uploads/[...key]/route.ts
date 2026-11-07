import { notFound } from "next/navigation";
import { LOCAL_TYPES, readLocal } from "@/server/local-uploads";

// GET /uploads/<key> — files saved by prototype-mode uploads. Keys contain a random UUID and never change.
export async function GET(_req: Request, { params }: RouteContext<"/uploads/[...key]">) {
  const key = (await params).key.join("/");
  const bytes = await readLocal(key);
  if (!bytes) notFound();
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": LOCAL_TYPES[key.split(".").pop()!], "cache-control": "public, max-age=31536000, immutable" },
  });
}
