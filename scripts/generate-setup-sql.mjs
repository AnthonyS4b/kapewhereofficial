// Concatenates the schema migrations and generated seed data into one file for
// the Supabase SQL editor. Run with: npm run setup:sql
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");
const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort();
const migrations = migrationFiles
  .map((file) =>
    readFileSync(join(migrationsDir, file), "utf8").trimEnd(),
  )
  .join("\n\n");
const seed = readFileSync(join(root, "supabase", "seed.sql"), "utf8").trimEnd();

const sql = `-- KapeWhere one-time setup for the Supabase SQL editor.
-- Contains the schema migrations and the 12 sample Quezon City cafes.
-- Run this once on a fresh Supabase project.

${migrations}

-- ---------------------------------------------------------------------------
-- Sample data
-- ---------------------------------------------------------------------------

${seed}
`;

const target = join(root, "supabase", "setup.sql");
writeFileSync(target, sql);
console.log(
  `Wrote ${target} (${migrationFiles.length} migrations, ${sql.split("\n").length} lines)`,
);
