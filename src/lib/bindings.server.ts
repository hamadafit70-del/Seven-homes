// Server-only access to the Worker's bindings (D1 database bound as DB in wrangler.jsonc).
import { env } from "cloudflare:workers";
import type { D1Database } from "@cloudflare/workers-types";

type AppEnv = { DB?: D1Database };

export function bindings(): AppEnv {
  return env as unknown as AppEnv;
}
