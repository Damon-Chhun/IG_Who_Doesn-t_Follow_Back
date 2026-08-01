/**
 * The export guide's single source of truth (§8). The idle panel
 * (`GuidePanel`) and the full guide (`Guide`) both render from this file —
 * no step text is retyped anywhere else.
 *
 * `text` fields are markdown-lite: `**bold**`, `*italic*`, and `` `code` ``
 * spans, rendered by `GuideText`. The step text and closing note are
 * transcribed verbatim from §8.2 — `steps.test.ts` pins them.
 */

export interface GuideStep {
  /** Verbatim step text from §8.2, markdown-lite. */
  text: string;
  /** Describes the action, not the pixels (§8.3) — used as image `alt`. */
  alt: string;
  /** Short on-screen control name, set in the wireframe placeholder (§8.3). */
  targetLabel: string;
  /**
   * Set once a real capture lands at `web/public/guide/<name>.png` (§8.3).
   * Until then, `GuideStepCard` renders a `GuidePlaceholder` instead — no
   * other code changes when a real image arrives.
   */
  imagePath?: string;
}

export interface GuidePlatform {
  id: "mobile" | "desktop";
  label: string;
  steps: GuideStep[];
}

const MOBILE_STEPS: GuideStep[] = [
  {
    text: "Open Instagram and go to your **profile**, then tap **☰** (top right).",
    alt: "The Instagram profile screen with the menu icon in the top right.",
    targetLabel: "☰",
  },
  {
    text: "Tap **Accounts Center** — near the top, under *Meta*.",
    alt: "The profile menu with Accounts Center listed near the top, under Meta.",
    targetLabel: "Accounts Center",
  },
  {
    text: "Tap **Your information and permissions**.",
    alt: "The Accounts Center menu with 'Your information and permissions' highlighted.",
    targetLabel: "Your information and permissions",
  },
  {
    text: "Tap **Download your information**.",
    alt: "The information and permissions screen with 'Download your information' highlighted.",
    targetLabel: "Download your information",
  },
  {
    text: "Tap **Download or transfer information**.",
    alt: "The download your information screen with 'Download or transfer information' highlighted.",
    targetLabel: "Download or transfer information",
  },
  {
    text: "Choose the **Instagram account** you want the data for, then tap **Next**.",
    alt: "The account picker with the target Instagram account selected and Next highlighted.",
    targetLabel: "Next",
  },
  {
    text: "Choose **Some of your information**. *(Not “All of your information” — that’s the multi-gigabyte one.)*",
    alt: "The information scope screen with 'Some of your information' selected instead of 'All of your information'.",
    targetLabel: "Some of your information",
  },
  {
    text: "Scroll to **Connections** and tick **Followers and following**. Leave every other box unticked, then tap **Next**.",
    alt: "The Connections section with only 'Followers and following' ticked.",
    targetLabel: "Followers and following",
  },
  {
    text: "Choose **Download to device**.",
    alt: "The delivery method screen with 'Download to device' highlighted.",
    targetLabel: "Download to device",
  },
  {
    text: "Set **Date range** to **All time** and **Format** to **JSON**. Media quality doesn’t matter — a connections-only export contains no media.",
    alt: "The download settings screen with Date range set to All time and Format set to JSON.",
    targetLabel: "Format: JSON",
  },
  {
    text: "Tap **Create files**. Instagram emails you when it’s ready, usually within a few minutes for this small an export.",
    alt: "The confirmation screen with 'Create files' highlighted.",
    targetLabel: "Create files",
  },
  {
    text: "Open the email (or *Download your information* in the app), tap **Download**, and bring the `.zip` back here. Don’t unzip it.",
    alt: "The notification or email with the Download button highlighted, ready to bring the .zip back to this app.",
    targetLabel: "Download",
  },
];

const DESKTOP_STEPS: GuideStep[] = [
  {
    text: "Go to **accountscenter.instagram.com** and sign in.",
    alt: "The accountscenter.instagram.com sign-in screen.",
    targetLabel: "accountscenter.instagram.com",
  },
  {
    text: "Click **Your information and permissions** → **Download your information**.",
    alt: "The Accounts Center menu with 'Your information and permissions' and 'Download your information' highlighted.",
    targetLabel: "Download your information",
  },
  {
    text: "Click **Download or transfer information**, pick your account, **Next**.",
    alt: "The download your information screen with 'Download or transfer information', the account picker, and Next highlighted.",
    targetLabel: "Next",
  },
  {
    text: "Choose **Some of your information**.",
    alt: "The information scope screen with 'Some of your information' selected.",
    targetLabel: "Some of your information",
  },
  {
    text: "Under **Connections**, tick **Followers and following** only. **Next**.",
    alt: "The Connections section with only 'Followers and following' ticked, and Next highlighted.",
    targetLabel: "Followers and following",
  },
  {
    text: "Choose **Download to device**, set **Date range: All time** and **Format: JSON**, then **Create files**.",
    alt: "The download settings screen with Download to device, Date range: All time, Format: JSON, and Create files highlighted.",
    targetLabel: "Create files",
  },
  {
    text: "When the email arrives, download the `.zip` and drop it on this page.",
    alt: "The email with the download link for the finished export.",
    targetLabel: "Download",
  },
];

export const MOBILE_PLATFORM: GuidePlatform = {
  id: "mobile",
  label: "Mobile app",
  steps: MOBILE_STEPS,
};

export const DESKTOP_PLATFORM: GuidePlatform = {
  id: "desktop",
  label: "Desktop web",
  steps: DESKTOP_STEPS,
};

/** Mobile first — it's the default tab (§8.1.1). */
export const PLATFORMS: GuidePlatform[] = [MOBILE_PLATFORM, DESKTOP_PLATFORM];

/**
 * Keyed lookup for the active tab. Unlike indexing `PLATFORMS`, this doesn't
 * need a `noUncheckedIndexedAccess` guard — every `GuidePlatform["id"]` is a
 * property of this object, not an arbitrary string.
 */
export const PLATFORM_BY_ID: Record<GuidePlatform["id"], GuidePlatform> = {
  mobile: MOBILE_PLATFORM,
  desktop: DESKTOP_PLATFORM,
};

/** The three settings from §8.1.3, rendered as a callout distinct from the steps. */
export const CRITICAL_SETTINGS: string[] = [
  "**Some of your information** (not *All of your information*)",
  "**Followers and following**, under *Connections* — ticked, alone",
  "**Format: JSON** (not HTML)",
];

/** §8.1.4–5: timing per export size, and why the small one is recommended. */
export const EXPECTATIONS =
  "The connections-only export is usually ready in **minutes**, and Instagram lets you know by email and by in-app notification. A full export can take **days** — and this app refuses to open it. The small export is what’s recommended here because it’s fast, and because a multi-gigabyte file can’t be opened in this app.";

/** Verbatim from §8.2, minus the quote marks the spec used to set it off. */
export const CLOSING_NOTE =
  "Instagram moves these menus around. If a label doesn’t match, search your Instagram settings for “Download your information” — that screen is the one you want.";

/** Condensed for the idle panel (§8.1 “In-app panel”) — six steps, no images. */
export const CONDENSED_STEPS: string[] = [
  "Profile → ☰ → Accounts Center → Your information and permissions → Download your information.",
  "Download or transfer information → pick your account → Next.",
  "Choose Some of your information — not All.",
  "Under Connections, tick Followers and following only, then Next.",
  "Download to device → Date range: All time → Format: JSON → Create files.",
  "Open the email, download the .zip, and drop it here. Don’t unzip it.",
];
