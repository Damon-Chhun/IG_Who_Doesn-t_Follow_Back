import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { App } from "../src/App";

// `test/fixtures/build.ts` resolves fixture paths off `import.meta.url`,
// which isn't a `file:` URL under the jsdom test environment this file needs
// for `render()` (see `test/tokens.test.ts`) — so this reads the one
// committed binary (§10.1) via `process.cwd()` instead of building one.
const HAPPY_PATH_ZIP = new Uint8Array(
  readFileSync(resolve(process.cwd(), "test/fixtures/happy-path.zip")),
);

function happyPathFile(): File {
  return new File([HAPPY_PATH_ZIP], "happy-path.zip", {
    type: "application/zip",
  });
}

/**
 * The tracer bullet's own acceptance test (#11): picking the committed
 * happy-path fixture renders the real headline and one entry per
 * non-follower, proving the seam between the parser (#10) and the screen.
 */
describe("App — tracer bullet (#11)", () => {
  it("renders the correct headline and one entry per non-follower", async () => {
    render(<App />);
    const input = screen.getByLabelText(/choose your export \.zip/i);

    fireEvent.change(input, { target: { files: [happyPathFile()] } });

    await waitFor(() => {
      expect(screen.getByText("312")).toBeInTheDocument();
    });
    expect(
      screen.getByText(/of 415 you follow don.t follow you back/i),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(312);
  });

  it("returns to idle from results via 'Choose a different file'", async () => {
    render(<App />);
    const input = screen.getByLabelText(/choose your export \.zip/i);
    fireEvent.change(input, { target: { files: [happyPathFile()] } });

    await waitFor(() => expect(screen.getByText("312")).toBeInTheDocument());

    fireEvent.click(
      screen.getByRole("button", { name: /choose a different file/i }),
    );

    expect(
      screen.getByLabelText(/choose your export \.zip/i),
    ).toBeInTheDocument();
  });

  it("returns to idle from a refusal via 'Choose a different file'", async () => {
    render(<App />);
    const input = screen.getByLabelText(/choose your export \.zip/i);
    const notAZip = new File(["not a zip"], "notes.txt", {
      type: "text/plain",
    });

    fireEvent.change(input, { target: { files: [notAZip] } });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /choose a different file/i }),
    );

    expect(
      screen.getByLabelText(/choose your export \.zip/i),
    ).toBeInTheDocument();
  });
});

/**
 * The §6 error taxonomy end to end (#13): the App wires `analyzeExport`'s
 * `ParseOutcome` into the §7.5 refusal card, canonical copy included, and the
 * card's guide link opens the same guide as the idle panel's.
 */
describe("App — refusal card (§6, §7.5, #13)", () => {
  afterEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  it("renders the canonical §6.1 copy for a not-a-zip refusal", async () => {
    render(<App />);
    const input = screen.getByLabelText(/choose your export \.zip/i);
    const notAZip = new File(["not a zip"], "notes.txt", {
      type: "text/plain",
    });

    fireEvent.change(input, { target: { files: [notAZip] } });

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /this file isn.t a readable zip/i,
        }),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("link", { name: /see export instructions/i }),
    ).not.toBeInTheDocument();
  });

  it("opens the export guide from a refusal's 'See export instructions' link", async () => {
    render(<App />);
    const input = screen.getByLabelText(/choose your export \.zip/i);
    // NOT_A_ZIP's showGuideLink is false (§6.1) — an oversize file is the
    // simplest refusal whose card does show the guide link.
    const oversizeFile = new File([new Uint8Array(2)], "full-export.zip", {
      type: "application/zip",
    });
    Object.defineProperty(oversizeFile, "size", { value: 600_000_000 });

    fireEvent.change(input, { target: { files: [oversizeFile] } });

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: /see export instructions/i }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("link", { name: /see export instructions/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /how to get the right export/i }),
      ).toBeInTheDocument();
    });
    expect(window.location.hash).toBe("#how-to-export");
  });
});

/**
 * The guide is a view flag plus a `#how-to-export` hash listener (§9.1, #12)
 * — these tests exercise that wiring at the `App` level rather than the
 * `Guide`/`GuidePanel` components in isolation.
 */
describe("App — export guide (§8, #12)", () => {
  afterEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  it("opens the full guide from the idle panel's 'See full instructions' link", async () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole("link", { name: /see full instructions/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /how to get the right export/i }),
      ).toBeInTheDocument();
    });
    expect(window.location.hash).toBe("#how-to-export");
  });

  it("opens straight into the guide when the page loads with #how-to-export", () => {
    window.history.replaceState(null, "", "#how-to-export");
    render(<App />);
    expect(
      screen.getByRole("heading", { name: /how to get the right export/i }),
    ).toBeInTheDocument();
  });

  it("returns to idle and clears the hash via 'Back'", async () => {
    window.history.replaceState(null, "", "#how-to-export");
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /back/i }));

    expect(
      screen.getByLabelText(/choose your export \.zip/i),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });
});
