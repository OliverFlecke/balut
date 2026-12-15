// Copies the preview bindings into the build output's `previews` block.
// `cf previews deploy` only binds what that block declares, and cf/config can't write it.
// Usage: CLOUDFLARE_PREVIEW_BUILD=true pnpm build && PREVIEW_DB_ID=<uuid> node scripts/preview-bindings.mjs
import { readFileSync, writeFileSync } from "node:fs";

const path = ".cloudflare/output/v1/workers/default/worker.config.json";
const id = process.env.PREVIEW_DB_ID;
if (!id) throw new Error("PREVIEW_DB_ID is not set");

const worker = JSON.parse(readFileSync(path, "utf8"));
const previews = { vars: {}, d1_databases: [] };
for (const [name, binding] of Object.entries(worker.env ?? {})) {
	if (binding.type === "text") previews.vars[name] = binding.value;
	if (binding.type === "d1") {
		previews.d1_databases.push({
			binding: name,
			database_id: id,
			database_name: binding.name,
		});
	}
}
// The preview database must be the preview build's, not production's.
if (!previews.d1_databases.every((d) => d.database_name.endsWith("-preview")))
	throw new Error("preview build points at a non-preview database");

worker.previews = previews;
writeFileSync(path, JSON.stringify(worker, null, 2));
console.log(`previews block: ${JSON.stringify(previews)}`);
