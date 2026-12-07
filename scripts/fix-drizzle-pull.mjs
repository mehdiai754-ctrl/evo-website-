// Patches drizzle-kit 0.31 pull output (src/server/db/schema.ts). Run via: npm run db:pull
// Fixes: empty-string defaults emitted as `.default(')`; citext/tsvector emitted as `unknown(...)`;
// the admin_users FK pointing at auth.users, which is outside schemaFilter.
// shortcut: citext is typed as text (case-insensitive compare stays in Postgres); drop once drizzle-kit handles it.
import { readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";

const dir = "src/server/db";
const file = `${dir}/schema.ts`;
const addImport = (src, name) =>
  src.replace(/import \{ ([^}]*) \} from "drizzle-orm\/pg-core"/, (_, names) => `import { ${names}, ${name} } from "drizzle-orm/pg-core"`);
const addDecl = (src, decl) => src.replace("\nexport ", `\n${decl}\n\nexport `);

let s = readFileSync(file, "utf8");
s = s.replaceAll(".default(')", ".default('')");
s = s.replace(/\t\/\/ TODO: failed to parse database type 'citext'\n(\t\w+: )unknown\(/g, "$1text(");
s = s.replace(/\t\/\/ TODO: failed to parse database type 'tsvector'\n(\t\w+: )unknown\(/g, "$1tsvector(");
if (s.includes("tsvector(")) {
  s = addImport(s, "customType");
  s = addDecl(s, 'const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });');
}
if (s.includes("foreignColumns: [users.id]")) {
  s = s.replaceAll("foreignColumns: [users.id]", "foreignColumns: [usersInAuth.id]");
  s = addImport(s, "pgSchema");
  s = addDecl(s, 'export const usersInAuth = pgSchema("auth").table("users", { id: uuid().primaryKey() });');
}
if (/unknown\(|\.default\('\)/.test(s)) throw new Error("schema.ts still has unparsed columns; extend scripts/fix-drizzle-pull.mjs");
writeFileSync(file, s);

// drizzle-kit also writes a migration and snapshot; migrations are owned by supabase/migrations.
rmSync(`${dir}/meta`, { recursive: true, force: true });
for (const f of readdirSync(dir)) if (f.endsWith(".sql")) rmSync(`${dir}/${f}`);
