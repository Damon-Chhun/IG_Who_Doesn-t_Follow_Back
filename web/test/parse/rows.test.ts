import { describe, it, expect } from "vitest";
import {
  extractRawHandle,
  indexRows,
  toDisplay,
  toHandle,
} from "../../src/parse/rows";

const row = (r: unknown): unknown => r;

describe("extractRawHandle — §4.3, first rule that yields a non-empty string", () => {
  it("takes title when non-empty, over value and href", () => {
    expect(
      extractRawHandle(
        row({
          title: "from_title",
          string_list_data: [
            {
              href: "https://www.instagram.com/from_href",
              value: "from_value",
            },
          ],
        }),
      ),
    ).toBe("from_title");
  });

  it("falls back to value when title is empty", () => {
    expect(
      extractRawHandle(
        row({
          title: "",
          string_list_data: [
            {
              href: "https://www.instagram.com/from_href",
              value: "from_value",
            },
          ],
        }),
      ),
    ).toBe("from_value");
  });

  it("falls back to value when title is absent — the following.json shape", () => {
    expect(
      extractRawHandle(row({ string_list_data: [{ value: "from_value" }] })),
    ).toBe("from_value");
  });

  it("treats a whitespace-only title as empty, and trims what it takes", () => {
    expect(
      extractRawHandle(
        row({ title: "   ", string_list_data: [{ value: "  spaced  " }] }),
      ),
    ).toBe("spaced");
  });

  it("takes the first non-empty value across string_list_data entries", () => {
    expect(
      extractRawHandle(
        row({ string_list_data: [{ value: "  " }, { value: "second" }] }),
      ),
    ).toBe("second");
  });

  it("falls back to the href tail when title and value are both unusable", () => {
    expect(
      extractRawHandle(
        row({ string_list_data: [{ href: "https://www.instagram.com/tail" }] }),
      ),
    ).toBe("tail");
  });

  it("strips the query string and trailing slash from the href tail", () => {
    expect(
      extractRawHandle(
        row({
          string_list_data: [
            { href: "https://www.instagram.com/tail/?hl=en&next=1" },
          ],
        }),
      ),
    ).toBe("tail");
  });

  it("percent-decodes the href tail", () => {
    expect(
      extractRawHandle(
        row({
          string_list_data: [
            { href: "https://www.instagram.com/caf%C3%A9_owner" },
          ],
        }),
      ),
    ).toBe("caf\u00e9_owner");
  });

  it("keeps a malformed percent escape verbatim rather than throwing", () => {
    expect(
      extractRawHandle(
        row({ string_list_data: [{ href: "https://www.instagram.com/100%" }] }),
      ),
    ).toBe("100%");
  });

  it("returns null when no rule yields anything", () => {
    expect(extractRawHandle(row({}))).toBeNull();
    expect(
      extractRawHandle(row({ title: "  ", string_list_data: [] })),
    ).toBeNull();
    expect(
      extractRawHandle(row({ string_list_data: [{ href: "https://x.com/" }] })),
    ).toBeNull();
    expect(extractRawHandle(row(null))).toBeNull();
    expect(extractRawHandle(row("a string"))).toBeNull();
  });

  it("ignores non-string title, value, and href", () => {
    expect(
      extractRawHandle(
        row({ title: 42, string_list_data: [{ value: null, href: 7 }] }),
      ),
    ).toBeNull();
  });
});

describe("toDisplay / toHandle — §4.4", () => {
  it("strips a leading @ and trims", () => {
    expect(toDisplay(" @someone ")).toBe("someone");
    expect(toHandle(" @someone ")).toBe("someone");
  });

  it("strips only the first @", () => {
    expect(toDisplay("@@double")).toBe("@double");
  });

  it("normalizes to NFC, so the decomposed spelling is the same handle", () => {
    const nfc = "caf\u00e9_owner";
    const nfd = "cafe\u0301_owner";
    expect(nfc).not.toBe(nfd);
    expect(toHandle(nfd)).toBe(toHandle(nfc));
    expect(toDisplay(nfd)).toBe(nfc);
  });

  it("lower-cases the handle but leaves the display alone", () => {
    expect(toHandle("UserName")).toBe("username");
    expect(toDisplay("UserName")).toBe("UserName");
  });

  it("uses toLowerCase, never toLocaleLowerCase — Turkish dotless ı (§4.4)", () => {
    // The two disagree on `I`. If the implementation ever picks the locale-aware
    // one, a Turkish-locale browser silently splits one account into two.
    expect("ISTANBUL_CAT".toLocaleLowerCase("tr")).toBe("ıstanbul_cat");
    expect(toHandle("ISTANBUL_CAT")).toBe("istanbul_cat");
  });

  it("leaves emoji handles intact", () => {
    expect(toHandle("🌙_Moon_Child")).toBe("🌙_moon_child");
    expect(toDisplay("🌙_Moon_Child")).toBe("🌙_Moon_Child");
  });
});

describe("indexRows — §4.4 deduplication", () => {
  const titled = (title: string): unknown => ({ title, string_list_data: [] });

  it("keys on the handle and keeps the first-seen display form", () => {
    const { index } = indexRows([titled("UserName"), titled("username")]);
    expect([...index]).toEqual([["username", "UserName"]]);
  });

  it("does not treat a duplicate as an error", () => {
    const { unreadable } = indexRows([titled("same"), titled("same")]);
    expect(unreadable).toBe(0);
  });

  it("accumulates into an existing index, so split files union", () => {
    const { index } = indexRows([titled("beta"), titled("gamma")]);
    const { index: unioned } = indexRows(
      [titled("gamma"), titled("delta")],
      index,
    );
    expect([...unioned.keys()]).toEqual(["beta", "gamma", "delta"]);
  });

  it("counts rows that yield no handle instead of dropping them silently", () => {
    const { index, unreadable } = indexRows([
      titled("ok"),
      {},
      { title: "  " },
    ]);
    expect(unreadable).toBe(2);
    expect(index.size).toBe(1);
  });
});
