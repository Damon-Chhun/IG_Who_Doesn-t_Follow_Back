# Spec — “Who doesn’t follow you back” web app

**Status:** complete, ready for `/to-tickets`
**Date:** 2026-07-31
**Supersedes:** the assumptions baked into `unfollowers.py`, which is broken (see §3.4)
**Map:** [#1](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/issues/1)

---

## 1. What is being built

A static, client-side React app. The user picks their Instagram data-export
`.zip`; the app reads it in the browser and renders the list of accounts they
follow that don’t follow them back.

No backend. No upload. No login. No scraping. The zip never leaves the tab.

### 1.1 In scope for v1

- Read a connections-only Instagram export zip from a file input or drag-and-drop.
- Compute and render **accounts you follow that don’t follow you back**.
- **Fans toggle** — invert the comparison (they follow you, you don’t follow back).
- **Search/filter** the rendered list.
- **Copy / export** the rendered list (clipboard + `.csv` download).
- Generated initial-tile avatars, colour-hashed from the username.
- An illustrated **how to get your export** guide, in-app and in the README (§8).
- A typed error taxonomy that refuses to render partial results (§6).

### 1.2 Out of scope

- Comparing two exports over time (“who unfollowed me since last time”).
- Real Instagram profile photos — the export contains none, and fetching them
  contradicts the no-network constraint.
- Fixing `unfollowers.py`. It moves to `legacy/` with a header comment recording
  the bug (§9.3); it is not repaired and not used as an oracle.
- Any server, account system, persistence, or analytics.
- Multi-gigabyte full exports. **Explicitly dropped 2026-07-31** — see §5.1.

### 1.3 Non-negotiable constraints (locked at charting)

| | |
|---|---|
| **Runtime** | Pure client-side. The zip never leaves the browser. No backend, no upload, ever. |
| **Avatars** | Generated initial-tiles, colour hashed from the username. Deterministic, offline, no network calls. |
| **Bad input** | Classify the failure, name the specific fix, refuse to render partial results. A half-complete export must never yield a plausible-looking wrong answer. |
| **v1 features** | Fans toggle · search/filter · copy/export |
| **Username extraction** | Take `title` when non-empty, else `string_list_data[].value`. Never `.value` alone. |

---

## 2. Terminology

Used consistently in code, UI copy, and tickets.

| Term | Meaning |
|---|---|
| **Export** | The `.zip` Instagram produces from *Download your information*. |
| **Connections-only export** | An export requested with just *Followers and following* ticked. ~150 KB. The only supported shape. |
| **Following** | Accounts the user follows. From `following.json`. |
| **Followers** | Accounts that follow the user. From `followers_N.json`. |
| **Non-follower** | In *following*, not in *followers*. **The primary result.** |
| **Fan** | In *followers*, not in *following*. The inverted result. |
| **Mutual** | In both. Reported as a count only. |
| **Handle** | A normalized Instagram username used as the set key (§4.4). |
| **Refusal** | A classified error state that renders no list at all (§6). |

---

## 3. The export format (verified, not assumed)

Verified 2026-07-31 against a real connections-only export (147 KB, 7 files,
15 followers / 415 following). Source: [#4](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/issues/4).

### 3.1 Layout

A connections-only export contains exactly seven files, with **no top-level
wrapper directory**:

```
connections/contacts/synced_contacts.json
connections/followers_and_following/followers_1.json
connections/followers_and_following/following.json
connections/followers_and_following/close_friends.json
connections/followers_and_following/follow_requests_you've_received.json
connections/followers_and_following/recent_follow_requests.json
connections/followers_and_following/recently_unfollowed_profiles.json
```

The apostrophe in `follow_requests_you've_received.json` is a literal character
in the path. Matching must not choke on it.

**Unverified:** whether a full export nests these paths under a wrapper folder.
The matcher in §4.2 tolerates one optional leading path component so that both
work, but full exports are rejected on size anyway (§5.1).

### 3.2 The two files have different shapes

|  | `followers_1.json` | `following.json` |
|---|---|---|
| Top level | bare array | object, single key `relationships_following` |
| Username lives in | `string_list_data[0].value` | **`title`** |
| `title` | empty string | the username |
| `string_list_data[0]` keys | `href`, `value`, `timestamp` | `href`, `timestamp` — **no `value`** |

Measured: 15/15 follower entries carry `value`; **0/415** following entries do,
while 415/415 carry a non-empty `title`. Every entry in both files has exactly
one `string_list_data` element.

### 3.3 A third shape, which must never be counted

`close_friends.json`, `recently_unfollowed_profiles.json`,
`recent_follow_requests.json`, and `follow_requests_you've_received.json` use
`{timestamp, media, label_values: [{label, value}], fbid}` — no
`string_list_data` at all. Two of them are objects despite naming a collection.

The path matcher (§4.2) must exclude all four by exact anchored match. Note that
a naive `startsWith("followers")` test would still exclude
`follow_requests_you've_received.json` only by the underscore at index 6 — do
not rely on prefix tests.

### 3.4 Why `unfollowers.py` is not an oracle

It reads only `string_list_data[].value`, so it parses **zero** following
entries and prints `0 of 0 don't follow you back (15 followers, 0 following)` on
a complete, valid export. It fails silently — the exact “confidently wrong” mode
this app exists to prevent. Correctness is established by the fixtures in §10,
not by agreement with the script.

---

## 4. Parsing

A framework-free module under `web/src/parse/`. No React imports. Fully unit
tested. Exposes one entry point:

```ts
type ParseOutcome =
  | { ok: true; result: Analysis }
  | { ok: false; failure: Failure };   // Failure defined in §6

async function analyzeExport(file: File): Promise<ParseOutcome>;
```

`analyzeExport` never throws. Every internal throw is caught and mapped to a
`Failure`.

### 4.1 Pipeline

Ordered. The first check that fails produces the refusal; later checks do not run.

1. **Size guard** — `file.size > 500_000_000` → `EXPORT_TOO_LARGE`. This is a
   product guard, not a platform limit; see §5.4 for why the number is what it
   is.
2. **Read** — `await file.arrayBuffer()`. Any rejection → `EXPORT_TOO_LARGE`.
   The rejection value is engine-specific and must not be matched on: Chrome
   rejects with a `NotReadableError` `DOMException`, not a `RangeError` (§5.4).
   Catch the rejection, don't inspect it.
3. **Signature** — first two bytes must be `0x50 0x4B` (`PK`) → else `NOT_A_ZIP`.
4. **Entry list** — `fflate.unzip` with a `filter` (§5.2). A failure to read the
   archive structure → `NOT_A_ZIP`. Ignore directory entries and anything under
   `__MACOSX/`. The filter callback sees **every** entry name, so record the
   full name list as a side effect of filtering — the §6 rules 3 and 4 need it,
   and this is the only way to get it without a second pass or any inflation.
5. **Classify what was found** — `CATEGORY_MISSING`, `HTML_EXPORT`,
   `FOLLOWING_LIST_MISSING`, or `FOLLOWERS_LIST_MISSING` (§6).
6. **Decode + parse** each matched file as UTF-8 JSON. Any `JSON.parse` throw or
   top-level shape mismatch → `FILE_UNREADABLE`.
7. **Extract handles** row by row (§4.3). Any row that yields no usable handle →
   `ROWS_UNREADABLE`. Zero tolerance, by design.
8. **Compute** the analysis (§4.5).

### 4.2 Path matching

Case-insensitive, anchored, one optional leading path component:

```ts
const FOLLOWERS = /^(?:[^/]+\/)?connections\/followers_and_following\/followers(?:_\d+)?\.json$/i;
const FOLLOWING = /^(?:[^/]+\/)?connections\/followers_and_following\/following\.json$/i;
```

- **Multiple follower files.** Large accounts split into `followers_1.json`,
  `followers_2.json`, … All matches are read and unioned. Both `followers.json`
  and `followers_1.json` are accepted.
- **Exactly one** `following.json` is expected. Two or more matches (only
  possible via a wrapper-folder collision) → `FILE_UNREADABLE`.
- Anything not matching either pattern is ignored entirely, including the four
  third-shape files in §3.3 and `synced_contacts.json`.

### 4.3 Handle extraction

Per row, in order — the first rule that yields a non-empty string wins:

1. `row.title`, trimmed.
2. The first non-empty `row.string_list_data[i].value`, trimmed.
3. The last non-empty path segment of the first
   `row.string_list_data[i].href`, with any query string and trailing slash
   stripped, percent-decoded.

If all three fail, the row is **unreadable** → `ROWS_UNREADABLE`.

Top-level shapes accepted:

- `followers_N.json` — a bare array. Anything else → `FILE_UNREADABLE`.
- `following.json` — an object with an array at `relationships_following`.
  Anything else → `FILE_UNREADABLE`. (Accept a bare array too, defensively, and
  note it as a schema drift signal in the console; do **not** refuse.)

### 4.4 Normalization

The set key is the **handle**: `NFC` normalized, leading `@` stripped, trimmed,
then `toLowerCase()` — never `toLocaleLowerCase()`, which mangles Turkish `I`.

The **display name** is the first-seen original (pre-lowercase) form for that
handle. Duplicates within a file are deduplicated on the handle; a duplicate is
not an error.

### 4.5 Analysis

```ts
interface Account { handle: string; display: string; href: string | null }

interface Analysis {
  nonFollowers: Account[];   // following \ followers   — the primary result
  fans: Account[];           // followers \ following
  counts: {
    following: number; followers: number;
    nonFollowers: number; fans: number; mutuals: number;
  };
  source: { fileName: string; byteSize: number };
}
```

Both lists are sorted by `handle`, ascending, using
`Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })`.

`href` is `https://www.instagram.com/<display>/` — constructed, not taken from
the export, so a malformed `href` in the file can never produce a bad link.

### 4.6 Legitimate zeros are not errors

Presence of the file, not the count, decides. A file that is present, parses,
and contains zero rows is **valid**:

| Situation | Behaviour |
|---|---|
| `following.json` present, 0 rows | Valid. Empty result. Copy: *“You don’t follow anyone yet, so there’s nobody who could be ignoring you.”* |
| `followers_N.json` present, 0 rows | Valid. Every followed account is a non-follower. Render normally, with a note: *“Nobody follows you back yet — all 415 accounts you follow are listed below.”* |
| Both present, 0 rows | Valid. Empty result, both notes collapse to: *“This export has no followers and no following.”* |
| Either file absent | **Refusal** — `FOLLOWING_LIST_MISSING` / `FOLLOWERS_LIST_MISSING` (§6). |

---

## 5. Zip reading

### 5.1 The multi-gigabyte constraint is dropped

**Decision 2026-07-31.** The map locked “multi-gigabyte exports work.” That is
withdrawn. The app supports **connections-only exports** and rejects anything
large with a specific, actionable refusal that tells the user to request the
small export instead.

Rationale: a connections-only export is ~150 KB (measured: 147 KB for 415
following). Streaming zip reads to support gigabytes of media the app never
touches was the single largest source of complexity in the parser, in service of
a user who has an easier fix available — request the right export. The size guard
turns that from a technical limit into a piece of guidance.

**Consequence for the UI:** the export guide (§8) is load-bearing, not
decoration. It must make “tick only *Followers and following*” hard to miss.

### 5.2 Library and API

**`fflate`**, one-shot `unzip()` with a filter callback. ~8 KB gzipped, no
dependencies, MIT.

```ts
unzip(bytes, { filter: (f) => FOLLOWERS.test(f.name) || FOLLOWING.test(f.name) },
      (err, unzipped) => { … });
```

**Verified against fflate's source, not inferred** (see §5.4):

- `filter` is a real, documented option on both `unzip` (async) and `unzipSync`
  — `UnzipOptions.filter: (file: UnzipFileInfo) => boolean`, receiving
  `{ name, size, originalSize, compression }` read from the central directory.
- The filter is called **during the central-directory walk, before any entry
  data is touched.** Decompression sits inside the `if (filter(...))` branch, so
  a rejected entry is never inflated and never copied. This is the whole memory
  argument for §5.1 and it holds.
- The archive must still be **fully in memory as one `Uint8Array`** — fflate
  locates the end-of-central-directory record by scanning backwards from the
  last byte. There is no ranged/streamed variant of this API. That is the reason
  the size guard exists.
- Instagram's connections export stores its JSON entries with **compression
  method 0 (Stored)** — measured: all 7 entries, 146 KB uncompressed in a 147 KB
  zip. Matched entries are therefore copied out with a slice, not inflated at
  all. Deflated entries (method 8) are handled too; anything else makes fflate
  error with `unknown compression type`, which maps to `FILE_UNREADABLE` (§6).

Rejected: `JSZip` (~10× bundle for no benefit here); fflate's streaming `Unzip`
(correct for gigabytes, unnecessary complexity once §5.1 is decided). If the
constraint is ever restored, `analyzeExport` is the seam — swap the reader
behind it, leave §4.3 onward untouched. `File.slice()` / `Blob.stream()` would
be the primitives for that: per the File API spec, `slice()` returns a view over
the blob's bytes without materialising them, so a streaming reader could read
the central directory from the tail and then range-read only the entries it
wants. Not needed at v1's scope.

### 5.3 Zip64 and encryption

**Zip64 is handled by fflate** — correcting an earlier assumption in this spec.
Its central-directory reader detects the Zip64 EOCD locator and record and takes
the entry count and directory offset from them, and its per-entry header reader
parses the Zip64 extra field (`0x0001`) for 64-bit sizes and offsets. No special
handling is needed on our side, and no Zip64-specific failure code exists.

This is moot in practice — the §4.1 size guard rejects anything large enough to
be Zip64 long before `unzip()` runs — but the spec should not claim a library
limitation that isn't there.

**Encryption is not supported and not detected.** fflate ignores the general
purpose bit flag, so an encrypted archive parses its central directory fine and
then fails when a *matched* entry is inflated. That surfaces as
`FILE_UNREADABLE` (§6 rule 7), not `NOT_A_ZIP`. Acceptable: Instagram does not
encrypt exports.

### 5.4 Verification record — issue #3 (2026-07-31)

The three claims below were previously written from model memory. They were
checked against primary sources; two survived, one was wrong.

**1. fflate's `filter` — CONFIRMED.** Read from `src/index.ts` on `master`
(`101arrowz/fflate`): the `unzip`/`unzipSync` implementations walk the central
directory and call `fltr({name, size, originalSize, compression})` per entry;
`inflateSync`/`inflate`/`slc` are only reached inside the true branch. The
doc comment on `UnzipFileFilter` states the contract. Also in that read: Zip64
support (correcting §5.3), the backwards EOCD scan (no ranged access), and
fflate's error codes — `13 = invalid zip data` is the one that means "this isn't
a zip", which is what `NOT_A_ZIP` should key on.

**2. The 1.5 GB guard — WRONG, replaced with 500 MB.** The old number was
invented. What the engines actually cap `ArrayBuffer` at, read from source:

| Engine | Max `ArrayBuffer` byte length (64-bit) |
|---|---|
| V8 (Chrome, Edge) | `32 GB − 1` with the sandbox on (`kMaxSafeBufferSizeForSandbox`) |
| SpiderMonkey (Firefox) | 16 GB (`ArrayBufferObject::ByteLengthLimit`) |
| JavaScriptCore (Safari) | 4 GiB (`MAX_ARRAY_BUFFER_SIZE`, `1ull << 32`) |

So **no engine's cap is the binding constraint** — the real ceiling is whether
the allocation succeeds. Blink's `FileReaderAccumulator::DidStartLoading`
truncates the blob size to a 32-bit `unsigned` before allocating, so in Chrome
`file.arrayBuffer()` on a ≥4 GiB file fails outright, and below that it fails
whenever the allocation fails — in both cases by **rejecting with a
`NotReadableError` `DOMException`**, per the File API's error mapping. There is
no `RangeError` on this path, which the old §4.1 assumed. Worse, a large
allocation can also take the tab down before any promise settles, which no
`catch` can cover.

Hence the guard is a **product decision, sized from measured data**, not a
platform limit: a real connections-only export is **147 KB for 415 following**
(~340 bytes per row). 500 MB leaves ~1.5 M follow rows of headroom — beyond any
plausible personal account — while sitting far below where browser allocation
gets unreliable. It exists to hand the user the actionable "request the small
export" message early, not to approximate a technical edge.

**3. `HTML_EXPORT` detection — narrowed.** No HTML export has been inspected
first-hand; the rule was rewritten to be defensible from what *is* known. Two
independent third-party implementations that consume Instagram exports document
the HTML variant as the same paths with a different extension —
`connections/followers_and_following/following.html` and `followers_1.html`.
The real JSON export on hand contains **zero** `.html` entries, so keying on the
specific paths cannot misfire on a JSON export. §6 rule 3 now tests those paths
first and falls back to "no `.json` anywhere and ≥1 `.html`", instead of the old
"any `.html` anywhere", which would have mislabelled any JSON export that
happened to ship a stray HTML file. Confidence: **medium** — the path shape is
corroborated but unverified at source. See §10.4.

**Dissolved rather than answered.** Issue #3 also asked about streaming reads,
ranged `File` access, JSZip's memory profile, and Zip64 for multi-GB archives.
Those questions were mooted by the §5.1 scope change, not resolved by research —
the app no longer supports the archives that made them matter.

---

## 6. Error taxonomy

The map’s posture: **classify the failure, name the specific fix, refuse to
render partial results.** Every failure below renders the refusal card (§7.5)
and nothing else. There is no partial mode and no threshold.

```ts
type FailureCode =
  | 'EXPORT_TOO_LARGE' | 'NOT_A_ZIP' | 'HTML_EXPORT' | 'CATEGORY_MISSING'
  | 'FOLLOWING_LIST_MISSING' | 'FOLLOWERS_LIST_MISSING'
  | 'FILE_UNREADABLE' | 'ROWS_UNREADABLE';

interface Failure {
  code: FailureCode;
  title: string;        // headline
  body: string;         // what happened, plain language
  fix: string;          // the exact next step
  detail?: string;      // technical line: paths, counts. Rendered small.
  showGuideLink: true | false;
}
```

Checks run in the order listed. `found` = matched entry names from §4.2.

| # | Code | Detection rule |
|---|---|---|
| 1 | `EXPORT_TOO_LARGE` | `file.size > 500_000_000`, or `file.arrayBuffer()` rejects for any reason (§5.4 — do not match on the error type). |
| 2 | `NOT_A_ZIP` | First two bytes ≠ `PK`, or `unzip()` fails to read the archive structure (fflate error code 13, `invalid zip data`). |
| 3 | `HTML_EXPORT` | No `found` entries **and** either (a) ≥1 entry matches the §4.2 patterns with `.html` in place of `.json`, or (b) the archive contains zero `.json` entries and ≥1 `.html` entry. Case-insensitive. |
| 4 | `CATEGORY_MISSING` | No `found` entries and rule 3 did not fire: no path in the archive starts with `connections/followers_and_following/` (after the optional wrapper component). |
| 5 | `FOLLOWING_LIST_MISSING` | ≥1 followers match, zero following matches. |
| 6 | `FOLLOWERS_LIST_MISSING` | ≥1 following match, zero followers matches. |
| 7 | `FILE_UNREADABLE` | A matched file fails to inflate (bad data, unsupported compression method, encrypted archive), fails UTF-8 decode, fails `JSON.parse`, has the wrong top-level shape, or `following.json` matched more than once. |
| 8 | `ROWS_UNREADABLE` | ≥1 row in a matched file yields no handle under all three rules of §4.3. |

Cases 5 and 6 are the sharpest: `unfollowers.py` bails only when *both* lists are
empty, so it prints “0 of 0” for one and marks every account a non-follower for
the other. Both are separate, explicitly-worded refusals here.

### 6.1 User-facing copy

Canonical. Ship these strings; don’t paraphrase in the UI.

**`EXPORT_TOO_LARGE`**
- **Title:** That file is too big to be a connections export
- **Body:** This app reads the small *Followers and following* export — normally
  well under a megabyte. A file this size is a full export with your photos and
  videos in it, which the browser can’t open here.
- **Fix:** Request a new export with only **Followers and following** ticked
  under *Connections*. It’s usually ready in minutes.
- **Detail:** `Selected file: 2.4 GB · limit: 500 MB`
- **Guide link:** yes

**`NOT_A_ZIP`**
- **Title:** This file isn’t a readable zip
- **Body:** The file couldn’t be opened as a zip archive. It may have been
  renamed, only partly downloaded, or unpacked already.
- **Fix:** Pick the original `.zip` Instagram sent you — the filename looks like
  `instagram-yourname-2026-07-31-abc123.zip`. If you already unzipped it,
  download it again.
- **Detail:** `Selected file: notes.txt · 12 KB`
- **Guide link:** no

**`HTML_EXPORT`**
- **Title:** This export is in HTML format, not JSON
- **Body:** Instagram can send your data as web pages or as JSON. This app reads
  the JSON version — the HTML one doesn’t contain the lists in a form it can
  compare.
- **Fix:** Request the export again and set **Format** to **JSON** before
  submitting. Everything else stays the same.
- **Detail:** `Found connections/followers_and_following/following.html, no connections JSON`
- **Guide link:** yes

**`CATEGORY_MISSING`**
- **Title:** This export doesn’t include your connections
- **Body:** The zip opened fine, but there’s no *Followers and following* data in
  it — that category wasn’t included when the export was requested.
- **Fix:** Request the export again and tick **Followers and following** under
  *Connections*.
- **Detail:** `No connections/followers_and_following/ in archive`
- **Guide link:** yes

**`FOLLOWING_LIST_MISSING`**
- **Title:** This export has your followers, but not who you follow
- **Body:** Both lists are needed to answer the question. With only one, the
  result would look right and be wrong — so nothing is shown.
- **Fix:** Request the export again with **Followers and following** ticked under
  *Connections* — the combined option, not *Followers* on its own.
- **Detail:** `followers_1.json found (15 entries) · following.json missing`
- **Guide link:** yes

**`FOLLOWERS_LIST_MISSING`**
- **Title:** This export has who you follow, but not your followers
- **Body:** Without the followers list, every account you follow would look like
  it’s ignoring you. That would be wrong, so nothing is shown.
- **Fix:** Request the export again with **Followers and following** ticked under
  *Connections* — the combined option, not *Following* on its own.
- **Detail:** `following.json found (415 entries) · followers_*.json missing`
- **Guide link:** yes

**`FILE_UNREADABLE`**
- **Title:** One of the connection files couldn’t be read
- **Body:** `following.json` is in the export but isn’t valid JSON in the shape
  this app expects. Rather than guess at a partial answer, nothing is shown.
- **Fix:** Download the export again — the file may have been damaged in
  transit. If a fresh download does the same thing, Instagram has changed the
  format and this app needs updating.
- **Detail:** `connections/followers_and_following/following.json · Unexpected token < at position 0`
- **Guide link:** no

**`ROWS_UNREADABLE`**
- **Title:** Some entries in this export couldn’t be read
- **Body:** 3 of 415 entries in `following.json` had no username in any expected
  place. Skipping them would quietly change the answer, so nothing is shown.
- **Fix:** Download the export again. If it repeats, Instagram has changed the
  format — please open an issue with the counts above.
- **Detail:** `following.json · 3 of 415 rows had no title, value, or href`
- **Guide link:** no

Substituted numbers and filenames are interpolated at runtime; the examples show
the shape. Counts in `detail` come from real parse state and are never guessed.

---

## 7. Interface

**Direction A — card grid**, chosen 2026-07-31 from three built mockups, kept at
`docs/mockups/mock-{a-grid,b-rows,c-editorial}.html`. Open them in a browser; each
has an Idle / Results / Error switcher in the top bar.

Why the others lost: **B (dense rows)** read as a developer tool — highest
information density and the best error state, but the generated avatars became
incidental rather than the thing that makes the screen worth looking at.
**C (editorial)** was the most distinctive and cheapest to build, but dropped
avatars entirely, which contradicts a locked constraint. A keeps the avatars as
the visual identity while staying calm enough for 300+ rows. Salvage from B: its
file-by-file `found / missing` table in the refusal detail (§6, `detail` field).

Mockup A is the visual reference for the build. It is a mockup, not a component
library — match its proportions, spacing rhythm, and palette; don’t port its
markup.

### 7.1 Design tokens

CSS custom properties on `:root`, overridden in
`@media (prefers-color-scheme: dark)`. Both themes ship; there is no theme
toggle in v1.

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#fbfbfa` | `#131311` |
| `--surface` | `#ffffff` | `#1c1c19` |
| `--line` | `#e7e5e0` | `#302f2b` |
| `--ink` | `#171614` | `#f2f0ec` |
| `--ink-2` | `#6d6a63` | `#a5a29a` |
| `--ink-3` | `#9b978e` | `#75726b` |
| `--accent` | `#2f5d50` | `#7fc5ae` |
| `--accent-soft` | `#e8f0ed` | `#1f2f2a` |
| `--danger` | `#8a3324` | `#e8907c` |
| `--danger-soft` | `#fbeae6` | `#2e1e1a` |

Radius `14px` cards / `10px` controls. System sans stack. Max content width
`1180px`.

### 7.2 States

One page, four mutually exclusive states: **idle → working → results | refusal**.

**Idle.** Two-up on ≥860px, stacked below. Left: dashed drop card, glyph,
“Choose your export .zip”, browse button, and a lock line — *“No upload, no
login. The file is read in your browser and never leaves this device.”* Right:
the export guide panel (§8.2). Drag-and-drop is active over the whole document,
with a visible drop overlay while a file is dragged.

**Working.** Replaces the drop card in place. Indeterminate, no fake percentage.
Parsing 147 KB is imperceptible; the state exists so a slow read doesn’t look
like a dead click. Show it only after 150ms to avoid a flash.

**Results.** §7.3.

**Refusal.** §7.5.

Any state can return to idle via “Choose a different file”. No state persists —
reload starts over. Nothing is written to `localStorage`, `sessionStorage`,
IndexedDB, or cookies.

### 7.3 Results

- **Headline:** `312` at 46px/640 weight, followed inline at 17px by *“of 415
  you follow don’t follow you back”*. Under the fans toggle it becomes `9` /
  *“fans — they follow you, you don’t follow back”*.
- **Copy button**, top right of the headline row.
- **Control bar**, sticky below the header: search input (left, flexes) and a
  two-button segmented control — *Doesn’t follow back* / *Fans*.
- **Grid:** `repeat(auto-fill, minmax(212px, 1fr))`, 10px gap.
- **Card:** 40px hash-coloured rounded-square avatar tile · username (545 weight,
  ellipsised) · `instagram.com/<name>` in `--ink-3` · `↗` on hover. The whole
  card is an `<a>` to the profile, `target="_blank"`, `rel="noopener noreferrer"`.
  Hover lifts 1px with a shadow.

**Search:** case-insensitive substring match on the handle, applied to the active
list. Filtering updates the visible count, never the headline count. Empty
result → *“No accounts match “xyz”.”*

**Fans toggle:** swaps list and headline. Search text persists across the toggle.

**Copy / export:** primary action copies newline-separated display names to the
clipboard and confirms inline (*“Copied 312 usernames”*, 2s). A secondary
`.csv` download emits `handle,display,profile_url` with a header row, filename
`instagram-non-followers-YYYY-MM-DD.csv`, built with `Blob` +
`URL.createObjectURL`. Both act on the **filtered** list, and say so when a
filter is active: *“Copy 18 shown”*.

### 7.4 Avatars

Deterministic, offline, no network:

```ts
function hue(handle: string): number {
  let h = 0;
  for (const c of handle) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
}
```

- **Light:** `background: hsl(H 72% 90%)`, `color: hsl(H 60% 28%)`
- **Dark:** `background: hsl(H 38% 24%)`, `color: hsl(H 70% 76%)`

Both pairs must clear **4.5:1** contrast at every hue; a unit test asserts this
across all 360 values. The glyph is the first alphanumeric character of the
display name, uppercased; if there is none (handle is only punctuation or
emoji), fall back to the first code point, and to `?` if that fails.

### 7.5 Refusal card

Centred, max 620px, `--surface`, 3px `--danger` left border. Uppercase tag →
title → body → the fix in an inset box → actions: **Choose a different file**
(primary) and **See export instructions** (ghost, shown when
`showGuideLink`). `detail` renders below at 12px in `--ink-3`, monospace.

The refusal is the only thing on screen. No empty grid, no zeroed counts.

### 7.6 Accessibility

- All interactive elements reachable and operable by keyboard; visible focus
  rings (never `outline: none` without a replacement).
- The result headline is an `aria-live="polite"` region; a refusal is
  `role="alert"`.
- The file input is a real `<input type="file">`, visually replaced but
  focusable and labelled.
- Segmented control uses `aria-pressed`; the grid is a `<ul>` of `<li>`; avatars
  are `aria-hidden` (the username is the accessible name).
- Text meets 4.5:1 in both themes. `prefers-reduced-motion` disables the hover
  lift and any transitions.
- Zoom to 200% without horizontal scroll.

### 7.7 Performance budget

The Instagram following cap is 7,500, so that is the design ceiling.

- Parse + render 7,500 accounts in **under 1s** on a 2020-class laptop; typing in
  search stays under **100ms** to repaint.
- Cards get `content-visibility: auto` with `contain-intrinsic-size: 62px` —
  cheap windowing without a dependency.
- Search filtering is debounced 120ms and matches against a precomputed
  lowercase handle array.
- Virtualization (`@tanstack/react-virtual`) is added **only** if the budget is
  missed on measurement. Not in v1 by default.

### 7.8 Browser support

Current Chrome, Firefox, Safari, Edge, plus iOS Safari and Chrome Android.
Requires `File.arrayBuffer`, `Intl.Collator`, CSS custom properties, and
`clipboard.writeText` (fall back to a selectable `<textarea>` if unavailable).
No IE, no polyfills.

---

## 8. The export guide

The app’s success depends on the user requesting the **right** export — small,
JSON, connections-only. The guide is a first-class feature, not README filler.
It appears in three places, all rendering from **one** source of truth:
`web/src/guide/steps.ts`.

- **In-app panel** on the idle screen (condensed: the six steps, no images).
- **In-app full guide**, reached from the panel’s “See full instructions” link
  and from every refusal card with `showGuideLink`. Deep-linkable at
  `#how-to-export`. Full step text plus images.
- **README section**, generated or manually kept in sync, with the same images.

### 8.1 Content requirements

Damon’s instruction, 2026-07-31: *more thorough, with images so it’s easier to
follow along.*

The guide must:

1. Cover **both** paths — the iOS/Android app and the desktop web
   (`accountscenter.instagram.com`) — as separate tabs, because the navigation
   differs. The mobile path is the default tab.
2. Give, for each step: the exact on-screen label to tap in **bold**, what
   screen the user lands on, and one image.
3. Call out the three settings that actually matter, visually distinct from the
   navigation steps:
   - **Some of your information** (not *All of your information*)
   - **Followers and following**, under *Connections* — ticked, alone
   - **Format: JSON** (not HTML)
4. Set expectations: the connections-only export is usually ready in **minutes**
   and arrives by email and in-app notification; a full export can take **days**
   and is rejected by this app (§5.1).
5. State plainly why the small export is being recommended — speed, and that the
   app can’t open a multi-gigabyte file.
6. Warn that Instagram’s labels shift between app versions, and give the fallback
   search term (*“Download your information”* in the app’s settings search) so a
   moved menu doesn’t strand the user.

### 8.2 Step text (canonical)

**Mobile (iOS / Android)**

1. Open Instagram and go to your **profile**, then tap **☰** (top right).
2. Tap **Accounts Center** — near the top, under *Meta*.
3. Tap **Your information and permissions**.
4. Tap **Download your information**.
5. Tap **Download or transfer information**.
6. Choose the **Instagram account** you want the data for, then tap **Next**.
7. Choose **Some of your information**. *(Not “All of your information” — that’s
   the multi-gigabyte one.)*
8. Scroll to **Connections** and tick **Followers and following**. Leave every
   other box unticked, then tap **Next**.
9. Choose **Download to device**.
10. Set **Date range** to **All time** and **Format** to **JSON**. Media quality
    doesn’t matter — a connections-only export contains no media.
11. Tap **Create files**. Instagram emails you when it’s ready, usually within a
    few minutes for this small an export.
12. Open the email (or *Download your information* in the app), tap
    **Download**, and bring the `.zip` back here. Don’t unzip it.

**Desktop web**

1. Go to **accountscenter.instagram.com** and sign in.
2. Click **Your information and permissions** → **Download your information**.
3. Click **Download or transfer information**, pick your account, **Next**.
4. Choose **Some of your information**.
5. Under **Connections**, tick **Followers and following** only. **Next**.
6. Choose **Download to device**, set **Date range: All time** and
   **Format: JSON**, then **Create files**.
7. When the email arrives, download the `.zip` and drop it on this page.

A closing note, verbatim: *“Instagram moves these menus around. If a label
doesn’t match, search your Instagram settings for “Download your information” —
that screen is the one you want.”*

### 8.3 Image assets

**Constraint:** images must be real screenshots captured from a real device, or
clearly-drawn wireframe diagrams. The build must not ship synthesized images
that imitate Instagram’s UI without being it — a fabricated screenshot that
looks real but shows a screen Instagram never rendered will mislead exactly the
user this guide is for.

**Shot list** — twelve mobile, seven desktop, one per step in §8.2. Committed to
`web/public/guide/`, named `mobile-01.png` … `mobile-12.png`,
`desktop-01.png` … `desktop-07.png`.

Each capture must:

- Show the **whole screen**, cropped to the device viewport, portrait for mobile.
- Have the target control **annotated** — a 3px `--accent` rounded rectangle
  outline, added after capture. One annotation per image.
- Be **redacted**: the account’s username, display name, profile photo, email
  address, and any visible follower counts blurred or blocked out. The guide is
  public; the export is personal data.
- Ship as PNG, ≤1200px on the long edge, ≤150 KB after compression, with a `2x`
  variant only where text would otherwise be unreadable.
- Have an `alt` describing the action, not the pixels — e.g. *“The Accounts
  Center menu with ‘Your information and permissions’ highlighted”* — authored
  in `steps.ts` alongside the step text.

**Until real captures exist**, the guide renders a labelled wireframe SVG
placeholder per step (flat shapes, obviously a diagram, the step’s target label
set in the app’s own type) so the layout, alt text, and step numbering are
complete and testable. Swapping in real PNGs must require no code change beyond
the asset path. Shipping v1 with placeholders is acceptable; shipping without
the step text is not.

### 8.4 Layout

Full guide: single column, max 720px. Steps are a numbered list; each step is
text left / image right on ≥760px, stacked below. Images sit in a `--surface`
card with a `--line` border and lazy-load (`loading="lazy"`). The three
critical settings from §8.1.3 render as a highlighted callout block, not as
ordinary steps. Mobile/desktop tabs are `role="tablist"`, keyboard operable,
and the choice is not persisted.

---

## 9. Stack and repo layout

### 9.1 Stack

| Concern | Decision | Why |
|---|---|---|
| Build | **Vite** | Standard for a static React SPA; `base: './'` makes GitHub Pages sub-path deploys work without config drift. |
| Language | **TypeScript**, `strict: true` | The parser is set logic over untrusted third-party JSON. `noUncheckedIndexedAccess` on. |
| UI | **React 18+**, function components, no state library | One page, a handful of `useState`. |
| Routing | **None** | Guide is a view flag plus a `#how-to-export` hash listener. No router dependency. |
| Zip | **fflate** (§5.2) | ~8 KB, filtered `unzip()`, MIT. The filter's behaviour is verified against fflate's source, not assumed — §5.4. |
| Styling | **CSS Modules + custom-property tokens** | Direction A is a dozen components; Tailwind and a component library both cost more than they return here. |
| Tests | **Vitest** + **@testing-library/react** | Vite-native; jsdom for component tests. |
| Lint/format | ESLint + Prettier, default configs | No bikeshedding. |

Runtime dependencies at ship: `react`, `react-dom`, `fflate`. Nothing else.

### 9.2 Layout

```
web/
  index.html
  vite.config.ts
  scripts/                 # build-time checks, run by Node, never bundled
    no-network-guard.mjs   # the §9.4 CI guard
  public/guide/            # screenshots + placeholder SVGs
  src/
    parse/                 # zip, schema, handles, sets — no React
      analyze.ts           # analyzeExport(), the public seam
      paths.ts  rows.ts  sets.ts  failures.ts
    ui/                    # Idle, Working, Results, Refusal, Card, Avatar, Controls
    guide/steps.ts         # single source of truth for guide content
    tokens.css
  test/
    fixtures/              # §10
legacy/
  unfollowers.py           # moved, unrepaired, header comment records the bug
docs/
  spec-web-app.md
```

### 9.3 `unfollowers.py`

Moves to `legacy/unfollowers.py` unchanged, with a header comment: what it does,
that it under-reports because it reads only `string_list_data[].value`, and a
pointer to §3.4 and issue #4. The README stops presenting it as the way to use
this repo. It is not deleted — it is where the project started.

### 9.4 Deployment

GitHub Pages from the repo, served under `/IG_Who_Doesn-t_Follow_Back/`.
Requirements the app must satisfy: `base: './'`, all asset paths relative, no
server-side rewrites, no environment variables, no runtime configuration. Build
output is fully static.

Pages must be turned on once, out of band — the workflow's `GITHUB_TOKEN` has
`pages: write` for deployments but not the admin rights to create the site, so
`configure-pages`' `enablement: true` fails there. Either Settings → Pages →
Source: GitHub Actions, or `gh api --method POST repos/<owner>/<repo>/pages -f
build_type=workflow`. The repo must also be public, or on a plan that covers
Pages for private repos.

**No runtime network requests of any kind.** No fonts, no CDN, no analytics, no
error reporting. A CI check (`web/scripts/no-network-guard.mjs`, added in
[#9](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/issues/9)) fails
the build if the bundle contains an absolute or protocol-relative URL outside
this allowlist:

| Prefix | Why it is not a request |
|---|---|
| `https://www.instagram.com/` | Profile links the results list constructs (§7.4). `href`s the user clicks; the app never fetches them. |
| `https://accountscenter.instagram.com/` | The one link in the export guide (§8). |
| `http://www.w3.org/` | XML and SVG namespace identifiers. Names, not addresses — no user agent requests them. |
| `https://reactjs.org/docs/error-decoder.html` | React 18’s `formatProdErrorMessage` concatenates this into the text of an error it throws. A string in an exception, and it ships with the pinned React version. |

Each entry is a prefix running past its host into the path, so a lookalike host
cannot ride in on one. Adding an entry means adding its reason here and in the
guard. The guard is plain ESM annotated with JSDoc rather than a `.ts` file, but
`checkJs` holds it to the same strictness as the app (§9.1), and
`web/test/no-network-guard.test.ts` pins its behaviour.

---

## 10. Correctness and fixtures

With `unfollowers.py` broken (§3.4), correctness rests on fixtures.

### 10.1 Approach

Fixture **sources** are committed as JSON under `web/test/fixtures/src/`, and
zips are built deterministically at test time with `fflate.zipSync`. This keeps
the fixtures reviewable in diffs rather than opaque binaries.

**One exception:** a single committed binary,
`web/test/fixtures/happy-path.zip`, generated by the same script and checked in,
so manual QA and the mockup-to-app comparison have something to drag onto the
page. A test asserts it is byte-identical to a fresh build of its source, so it
can’t silently drift.

All usernames in fixtures are **fabricated**. The real export is gitignored,
contains real people, and is never committed, quoted, or copied into a fixture.

### 10.2 Cases

| Fixture | Contents | Expected |
|---|---|---|
| `happy-path` | `followers_1.json` (bare array, `value` shape, 15) + `following.json` (`relationships_following`, `title` shape, 415), 103 overlapping | `nonFollowers: 312`, `fans: 9`, `mutuals: 103` — the shape of the real export |
| `split-followers` | `followers_1.json` + `followers_2.json` | Unioned; no double-count of a handle in both |
| `title-and-value` | Rows exercising all three extraction rules, incl. `title` empty → `value`, and both absent → `href` | Every row resolves; no refusal |
| `case-and-unicode` | `UserName` vs `username`, NFC/NFD pairs, emoji handles, a leading `@` | Matched as one handle; display keeps the first-seen form |
| `noise-files` | Happy path plus all four third-shape files from §3.3 and `synced_contacts.json` | Byte-identical result to `happy-path` |
| `empty-following` | `following.json` present, zero rows | Valid, empty result, §4.6 copy |
| `empty-followers` | `followers_1.json` present, zero rows | Valid; all following are non-followers |
| `missing-following` | followers only | `FOLLOWING_LIST_MISSING` |
| `missing-followers` | following only | `FOLLOWERS_LIST_MISSING` |
| `html-export` | `connections/followers_and_following/{following,followers_1}.html`, no connections JSON | `HTML_EXPORT` via rule 3(a) |
| `html-only` | Only `.html` entries, none at the connections paths | `HTML_EXPORT` via rule 3(b) |
| `stray-html` | Happy path plus an unrelated `.html` entry | Normal result — the old "any `.html`" rule would have refused this (§5.4) |
| `no-connections` | Valid zip, other categories only, ≥1 `.json` | `CATEGORY_MISSING` |
| `stored-entries` | Happy path zipped with compression level 0, as Instagram does (§5.2) | Same result as `happy-path` |
| `corrupt-json` | `following.json` truncated mid-object | `FILE_UNREADABLE` |
| `bad-shape` | `following.json` is a bare array of strings | `FILE_UNREADABLE` |
| `unreadable-rows` | 3 rows with no title, value, or href | `ROWS_UNREADABLE`, detail says `3 of 415` |
| `not-a-zip` | A text file renamed `.zip` | `NOT_A_ZIP` |
| `oversize` | Stubbed `File` with `size = 6e8` | `EXPORT_TOO_LARGE`, without reading bytes |
| `unreadable-file` | Stubbed `File` whose `arrayBuffer()` rejects with a `NotReadableError` `DOMException` | `EXPORT_TOO_LARGE` — proves the catch doesn't key on `RangeError` (§5.4) |
| `wrapper-folder` | Happy path nested under `instagram-user-2026-07-31-abc123/` | Same result as `happy-path` |

### 10.3 Other required tests

- **Avatar contrast** — all 360 hues clear 4.5:1 in both themes (§7.4).
- **Sort stability** — `Intl.Collator` ordering asserted against a fixed list.
- **Copy/CSV output** — exact bytes for a known filtered list.
- **Component smoke tests** — idle renders the drop target; a refusal renders
  `role="alert"` and no grid; results render one `<li>` per account.
- **Performance** — parse + analyze 7,500 synthetic accounts under 1s in CI
  (generous ceiling; catches accidental O(n²)).

### 10.4 One-time manual verification

Before v1 ships, drop the real gitignored export into the app and confirm the
headline reads `312 of 415` against 15 followers, matching §10.2’s
`happy-path`. Record “verified against real export, 2026-07-31 shape” in the PR.
Do not commit the file, screenshot it, or paste usernames from it.

**Also outstanding: request one HTML-format export and list its entry paths.**
§6 rule 3 is built on third-party corroboration, not first-hand inspection
(§5.4). One export settles it. If the paths differ from
`connections/followers_and_following/*.html`, fix rule 3(a); rule 3(b) is the
safety net until then. This is cheap and worth doing before the error taxonomy
is called finished.

---

## 11. Acceptance criteria

v1 is done when:

1. Dropping a connections-only export renders the correct non-follower list, and
   the real export produces `312 of 415`.
2. `following.json`’s `title` shape parses — the bug in §3.4 cannot recur, and a
   fixture proves it.
3. All eight failure codes render their canonical copy from §6.1, refuse to show
   a list, and offer the guide link where specified.
4. An empty-but-present list is treated as a valid zero, not an error (§4.6).
5. Fans toggle, search, copy, and `.csv` export all work, and copy/CSV respect
   the active filter.
6. The guide ships with complete step text for both mobile and desktop, images or
   labelled placeholders for every step, and is reachable from the idle screen
   and from refusals.
7. The README carries the same export instructions and no longer presents
   `unfollowers.py` as the primary tool.
8. Light and dark both ship; keyboard navigation and the a11y items in §7.6 pass.
9. The built bundle makes zero network requests at runtime, verified in DevTools
   with the network tab open through a full parse.
10. It works served from the GitHub Pages sub-path.
11. Every fixture in §10.2 passes in CI.

---

## 12. Deferred

Recorded so `/to-tickets` doesn’t re-litigate them:

- **Streaming zip reads** for multi-gigabyte exports. The seam is
  `analyzeExport` (§5.2).
- **Comparing two exports** over time.
- **Sort options** beyond alphabetical (export order, timestamp from
  `string_list_data[].timestamp`).
- **Bulk unfollow helpers** — impossible without credentials, permanently out.
- **PWA / offline install.**
- **i18n.** English only in v1; all copy already lives in constants, so the
  extraction cost stays low.
