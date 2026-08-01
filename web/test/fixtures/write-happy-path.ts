/**
 * Rewrites the one committed fixture binary, `happy-path.zip` (§10.1).
 *
 * It exists so manual QA and the mockup-to-app comparison have something to
 * drag onto the page. `test/parse/fixtures.test.ts` fails when it drifts from
 * its source; this is how you fix that:
 *
 *     npx vite-node test/fixtures/write-happy-path.ts
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildZip } from "./build";

const target = fileURLToPath(new URL("./happy-path.zip", import.meta.url));
writeFileSync(target, buildZip(["happy-path"]));
console.log(`wrote ${target}`);
