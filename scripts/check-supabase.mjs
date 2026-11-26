// Checks the local Supabase configuration and the public read path.
// Run with: npm run check:supabase
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (!existsSync(".env.local")) {
  console.error(
    "No .env.local found. Copy .env.example to .env.local and add your Supabase keys.",
  );
  process.exit(1);
}

process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const missing = [
  ["NEXT_PUBLIC_SUPABASE_URL", url],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", anonKey],
].filter(([, value]) => !value);

if (missing.length > 0) {
  console.error(`Missing in .env.local: ${missing.map(([key]) => key).join(", ")}`);
  process.exit(1);
}

const supabase = createClient(url, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const results = [];

function errorMessage(error) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return JSON.stringify(error);
}

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
  } catch (error) {
    results.push({ name, ok: false, detail: errorMessage(error) });
  }
}

await check("cafe_search view", async () => {
  const { data, count, error } = await supabase
    .from("cafe_search")
    .select("id", { count: "exact" })
    .limit(1);
  if (error) throw error;
  return `${count ?? data?.length ?? 0} published cafes`;
});

await check("cafe_attributes", async () => {
  const { data, count, error } = await supabase
    .from("cafe_attributes")
    .select("id", { count: "exact" })
    .limit(1);
  if (error) throw error;
  return `${count ?? data?.length ?? 0} attribute rows`;
});

await check("public cafe sample", async () => {
  const { data, error } = await supabase
    .from("cafe_search")
    .select("slug, name")
    .order("name")
    .limit(3);
  if (error) throw error;
  if (!data || data.length === 0) return "empty (run supabase/seed.sql)";
  return data.map((row) => row.slug).join(", ");
});

await check("suggestions table", async () => {
  const { error } = await supabase.from("suggestions").select("id").limit(1);
  if (error) throw error;
  return "reachable (RLS hides non-admin rows)";
});

await check("server-side suggestion inserts", async () => {
  if (!serviceRoleKey) {
    return "SUPABASE_SERVICE_ROLE_KEY is missing; stored submissions will fail";
  }
  return "service role key is set (not printed)";
});

for (const result of results) {
  console.log(
    `${result.ok ? "OK  " : "FAIL"} ${result.name}: ${result.detail}`,
  );
}

if (results.some((result) => !result.ok)) {
  process.exit(1);
}
