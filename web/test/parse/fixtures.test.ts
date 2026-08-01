// @vitest-environment node
// Compares a file on disk with a fresh build of it, so it wants Node's
// `import.meta.url` rather than jsdom's.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { analyzeExport } from "../../src/parse/analyze";
import { buildZip } from "../fixtures/build";

const committed = new Uint8Array(
  readFileSync(new URL("../fixtures/happy-path.zip", import.meta.url)),
);

describe("the one committed fixture binary (§10.1)", () => {
  it("is byte-identical to a fresh build of its source", () => {
    // If this fails, the JSON under `fixtures/src/happy-path/` moved and the
    // zip did not. Rebuild it:
    //   npx vite-node test/fixtures/write-happy-path.ts
    expect(committed).toEqual(buildZip(["happy-path"]));
  });

  it("parses to the same answer as the built fixture", async () => {
    const outcome = await analyzeExport(
      new File([committed], "happy-path.zip", { type: "application/zip" }),
    );
    if (!outcome.ok)
      throw new Error(`expected ok, got ${outcome.failure.code}`);
    expect(outcome.result.counts).toEqual({
      following: 415,
      followers: 112,
      nonFollowers: 312,
      fans: 9,
      mutuals: 103,
    });
  });
});
