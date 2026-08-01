import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Results } from "../../src/ui/Results";
import type { Analysis } from "../../src/parse/analyze";

function account(handle: string): Analysis["nonFollowers"][number] {
  return {
    handle,
    display: handle,
    href: `https://www.instagram.com/${handle}/`,
  };
}

const analysis: Analysis = {
  nonFollowers: [account("a"), account("b"), account("c")],
  fans: [],
  counts: { following: 5, followers: 2, nonFollowers: 3, fans: 0, mutuals: 2 },
  source: { fileName: "export.zip", byteSize: 100 },
};

describe("Results (§7.3)", () => {
  it("renders one list item per non-follower", () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("renders the headline from the counts", () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(
      screen.getByText(/of 5 you follow don.t follow you back/i),
    ).toBeInTheDocument();
  });
});
