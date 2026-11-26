// Builds the one-paste repair SQL for a Supabase project that still contains
// the older Coffee Scout prototype. Run with: npm run repair:sql
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const reset = readFileSync(
  join(root, "supabase", "reset-legacy-prototype.sql"),
  "utf8",
).trimEnd();
const migrationsDir = join(root, "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();
const migrations = migrationFiles
  .map((file) => readFileSync(join(migrationsDir, file), "utf8").trimEnd())
  .join("\n\n");

function stripTransaction(sql) {
  const lines = sql.split("\n");
  const beginIndex = lines.findIndex(
    (line) => line.trim().toLowerCase() === "begin;",
  );
  const commitIndex = lines.findLastIndex(
    (line) => line.trim().toLowerCase() === "commit;",
  );

  if (beginIndex === -1 || commitIndex === -1 || commitIndex < beginIndex) {
    throw new Error("seed.sql must contain a single begin;/commit; wrapper");
  }

  return [
    ...lines.slice(0, beginIndex),
    ...lines.slice(beginIndex + 1, commitIndex),
    ...lines.slice(commitIndex + 1),
  ]
    .join("\n")
    .trim();
}

const seed = stripTransaction(
  readFileSync(join(root, "supabase", "seed.sql"), "utf8"),
);

const sql = `-- KapeWhere repair for a Supabase project that still has the old
-- Coffee Scout prototype schema.
--
-- Run this once in the Supabase SQL editor. It drops ONLY the old prototype's
-- public tables/views/functions, then installs KapeWhere's schema and sample
-- data in one transaction.
--
-- The guard at the top aborts if the old prototype is not present, so this
-- file is safe to keep around: it will not wipe a working KapeWhere database.

begin;

-- ---------------------------------------------------------------------------
-- 1. Remove the old prototype schema
-- ---------------------------------------------------------------------------

${reset}

-- ---------------------------------------------------------------------------
-- 2. Install the KapeWhere schema
-- ---------------------------------------------------------------------------

${migrations}

-- ---------------------------------------------------------------------------
-- 3. Sample data
-- ---------------------------------------------------------------------------

${seed}

commit;

-- Refresh PostgREST's schema cache after the transaction commits.
notify pgrst, 'reload schema';
`;

const target = join(root, "supabase", "repair-existing-project.sql");
writeFileSync(target, sql);
console.log(
  `Wrote ${target} (${migrationFiles.length} migrations, ${sql.split("\n").length} lines)`,
);
