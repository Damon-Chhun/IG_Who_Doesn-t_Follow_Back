import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { GuidePanel } from "../../src/guide/GuidePanel";

describe("GuidePanel (§8.1 in-app panel)", () => {
  it("renders exactly six condensed steps", () => {
    render(<GuidePanel />);
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
  });

  it("links to the full guide at #how-to-export", () => {
    render(<GuidePanel />);
    expect(
      screen.getByRole("link", { name: /see full instructions/i }),
    ).toHaveAttribute("href", "#how-to-export");
  });
});
