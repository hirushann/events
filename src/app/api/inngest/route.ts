import { serve } from "inngest/next";
import { functions, inngest } from "@/server/jobs";

// Inngest calls this to discover and run jobs; requests are signed (INNGEST_SIGNING_KEY) outside dev mode.
export const { GET, POST, PUT } = serve({ client: inngest, functions });
