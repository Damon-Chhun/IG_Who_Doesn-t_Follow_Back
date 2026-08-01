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

  it("renders no zero note when neither count is zero", () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    expect(
      screen.queryByText(
        /don.t follow anyone yet|nobody follows you back|no followers and no following/i,
      ),
    ).not.toBeInTheDocument();
  });
});

describe("Results — §4.6 legitimate-zero copy variants", () => {
  it("following=0: 'You don't follow anyone yet...'", () => {
    const zeroFollowing: Analysis = {
      ...analysis,
      nonFollowers: [],
      fans: [account("a"), account("b")],
      counts: {
        following: 0,
        followers: 2,
        nonFollowers: 0,
        fans: 2,
        mutuals: 0,
      },
    };
    render(<Results analysis={zeroFollowing} onReset={vi.fn()} />);
    expect(
      screen.getByText(
        /you don.t follow anyone yet, so there.s nobody who could be ignoring you/i,
      ),
    ).toBeInTheDocument();
  });

  it("followers=0: 'Nobody follows you back yet...'", () => {
    const zeroFollowers: Analysis = {
      ...analysis,
      nonFollowers: [account("a"), account("b")],
      fans: [],
      counts: {
        following: 2,
        followers: 0,
        nonFollowers: 2,
        fans: 0,
        mutuals: 0,
      },
    };
    render(<Results analysis={zeroFollowers} onReset={vi.fn()} />);
    expect(
      screen.getByText(
        /nobody follows you back yet — all 2 accounts you follow are listed below/i,
      ),
    ).toBeInTheDocument();
  });

  it("both=0: 'This export has no followers and no following.'", () => {
    const bothZero: Analysis = {
      ...analysis,
      nonFollowers: [],
      fans: [],
      counts: {
        following: 0,
        followers: 0,
        nonFollowers: 0,
        fans: 0,
        mutuals: 0,
      },
    };
    render(<Results analysis={bothZero} onReset={vi.fn()} />);
    expect(
      screen.getByText(/this export has no followers and no following/i),
    ).toBeInTheDocument();
  });
});
