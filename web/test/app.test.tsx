import { describe, it, expect } from "vitest";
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
