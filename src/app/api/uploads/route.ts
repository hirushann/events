import { localUploadsEnabled, verifyLocalUpload, writeLocal } from "@/server/local-uploads";

// PUT /api/uploads?key&type&size&exp&sig — prototype-mode upload target (R2 stand-in). The signed query comes from
// createUpload, which already checked the host's access; type and exact size must match what was signed.
export async function PUT(req: Request) {
  if (!localUploadsEnabled()) return new Response("Not found", { status: 404 });
  const allowed = verifyLocalUpload(new URL(req.url).searchParams);
  if (!allowed) return new Response("Forbidden", { status: 403 });
  if (req.headers.get("content-type") !== allowed.type) return new Response("Wrong content type", { status: 400 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength !== allowed.size) return new Response("Wrong size", { status: 400 });
  await writeLocal(allowed.key, bytes);
  return new Response(null, { status: 200 });
}
