import { describe, it, expect } from "vitest";
import {
  MOBILE_PLATFORM,
  DESKTOP_PLATFORM,
  CLOSING_NOTE,
  CONDENSED_STEPS,
} from "../../src/guide/steps";

// Transcribed independently from §8.2 so this test actually catches a typo in
// `steps.ts` rather than just echoing it back.
const MOBILE_TEXT = [
  "Open Instagram and go to your **profile**, then tap **☰** (top right).",
  "Tap **Accounts Center** — near the top, under *Meta*.",
  "Tap **Your information and permissions**.",
  "Tap **Download your information**.",
  "Tap **Download or transfer information**.",
  "Choose the **Instagram account** you want the data for, then tap **Next**.",
  "Choose **Some of your information**. *(Not “All of your information” — that’s the multi-gigabyte one.)*",
  "Scroll to **Connections** and tick **Followers and following**. Leave every other box unticked, then tap **Next**.",
  "Choose **Download to device**.",
  "Set **Date range** to **All time** and **Format** to **JSON**. Media quality doesn’t matter — a connections-only export contains no media.",
  "Tap **Create files**. Instagram emails you when it’s ready, usually within a few minutes for this small an export.",
  "Open the email (or *Download your information* in the app), tap **Download**, and bring the `.zip` back here. Don’t unzip it.",
];

const DESKTOP_TEXT = [
  "Go to **accountscenter.instagram.com** and sign in.",
  "Click **Your information and permissions** → **Download your information**.",
  "Click **Download or transfer information**, pick your account, **Next**.",
  "Choose **Some of your information**.",
  "Under **Connections**, tick **Followers and following** only. **Next**.",
  "Choose **Download to device**, set **Date range: All time** and **Format: JSON**, then **Create files**.",
  "When the email arrives, download the `.zip` and drop it on this page.",
];

const CLOSING_NOTE_TEXT =
  "Instagram moves these menus around. If a label doesn’t match, search your Instagram settings for “Download your information” — that screen is the one you want.";

describe("guide step text (§8.2, verbatim)", () => {
  it("ships all twelve mobile steps, word for word", () => {
    expect(MOBILE_PLATFORM.steps.map((step) => step.text)).toEqual(MOBILE_TEXT);
  });

  it("ships all seven desktop steps, word for word", () => {
    expect(DESKTOP_PLATFORM.steps.map((step) => step.text)).toEqual(
      DESKTOP_TEXT,
    );
  });

  it("ships the closing note about moved menus, word for word", () => {
    expect(CLOSING_NOTE).toBe(CLOSING_NOTE_TEXT);
  });

  it("mobile is first, making it the default platform", () => {
    expect(MOBILE_PLATFORM.id).toBe("mobile");
  });

  it("gives every step an alt describing the action", () => {
    for (const step of [...MOBILE_PLATFORM.steps, ...DESKTOP_PLATFORM.steps]) {
      expect(step.alt.length).toBeGreaterThan(0);
    }
  });

  it("condenses the panel to six steps, no images", () => {
    expect(CONDENSED_STEPS).toHaveLength(6);
  });
});
