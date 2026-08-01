import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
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

const analysisWithFans: Analysis = {
  nonFollowers: [account("alice"), account("bob"), account("carla")],
  fans: [account("ferris"), account("finn")],
  counts: { following: 5, followers: 4, nonFollowers: 3, fans: 2, mutuals: 2 },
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

describe("Results — search (§7.3, §7.7)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("filters the visible list without changing the headline count", () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: /search accounts/i }),
      { target: { value: "b" } },
    );
    act(() => vi.advanceTimersByTime(150));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("is a case-insensitive substring match on the handle", () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: /search accounts/i }),
      { target: { value: "A" } },
    );
    act(() => vi.advanceTimersByTime(150));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it('shows "No accounts match" for an unmatched query', () => {
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: /search accounts/i }),
      { target: { value: "xyz" } },
    );
    act(() => vi.advanceTimersByTime(150));
    expect(screen.getByText(/no accounts match .xyz./i)).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});

describe("Results — fans toggle (§7.3)", () => {
  it("swaps the list and headline when Fans is pressed", () => {
    render(<Results analysis={analysisWithFans} onReset={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Fans" }));
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(
      screen.getByText(/fans — they follow you, you don.t follow back/i),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("ferris")).toBeInTheDocument();
  });

  it("marks the active segment with aria-pressed", () => {
    render(<Results analysis={analysisWithFans} onReset={vi.fn()} />);
    const nonFollowersBtn = screen.getByRole("button", {
      name: "Doesn’t follow back",
    });
    const fansBtn = screen.getByRole("button", { name: "Fans" });
    expect(nonFollowersBtn).toHaveAttribute("aria-pressed", "true");
    expect(fansBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(fansBtn);
    expect(nonFollowersBtn).toHaveAttribute("aria-pressed", "false");
    expect(fansBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the search text across the toggle", () => {
    vi.useFakeTimers();
    render(<Results analysis={analysisWithFans} onReset={vi.fn()} />);
    const input = screen.getByRole("textbox", { name: /search accounts/i });
    fireEvent.change(input, { target: { value: "carla" } });
    act(() => vi.advanceTimersByTime(150));
    fireEvent.click(screen.getByRole("button", { name: "Fans" }));
    expect(
      screen.getByRole("textbox", { name: /search accounts/i }),
    ).toHaveValue("carla");
    vi.useRealTimers();
  });
});

describe("Results — copy (§7.3, §7.8)", () => {
  const originalClipboard = navigator.clipboard;

  afterEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    });
  });

  it("writes newline-separated display names and confirms inline", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy list" }));
    });
    expect(writeText).toHaveBeenCalledWith("a\nb\nc");
    expect(screen.getByText("Copied 3 usernames")).toBeInTheDocument();
  });

  it("labels the button with the filtered count and copies only what's shown", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: /search accounts/i }),
      { target: { value: "b" } },
    );
    act(() => vi.advanceTimersByTime(150));
    const button = screen.getByRole("button", { name: "Copy 1 shown" });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(writeText).toHaveBeenCalledWith("b");
    vi.useRealTimers();
  });

  it("falls back to a selectable textarea when clipboard.writeText is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy list" }));
    });
    expect(
      screen.getByRole("textbox", { name: /usernames to copy/i }),
    ).toHaveValue("a\nb\nc");
  });
});

describe("Results — CSV download (§7.3)", () => {
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;
  let capturedAnchor: HTMLAnchorElement | null;
  let clickCount: number;

  beforeEach(() => {
    capturedAnchor = null;
    clickCount = 0;
    createObjectURL = vi.fn(() => "blob:mock-url");
    revokeObjectURL = vi.fn();
    URL.createObjectURL =
      createObjectURL as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      clickCount += 1;
    });
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const element = originalCreateElement(tag);
      if (tag === "a") capturedAnchor = element as HTMLAnchorElement;
      return element;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds a CSV blob and downloads it under the dated filename", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 7, 1));
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]![0] as Blob;
    expect(blob.type).toContain("text/csv");
    expect(clickCount).toBe(1);
    expect(capturedAnchor?.download).toBe(
      "instagram-non-followers-2026-08-01.csv",
    );
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    vi.useRealTimers();
  });

  it("labels the button and downloads only the filtered list when a filter is active", () => {
    vi.useFakeTimers();
    render(<Results analysis={analysis} onReset={vi.fn()} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: /search accounts/i }),
      { target: { value: "b" } },
    );
    act(() => vi.advanceTimersByTime(150));
    fireEvent.click(
      screen.getByRole("button", { name: "Download 1 shown as CSV" }),
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
