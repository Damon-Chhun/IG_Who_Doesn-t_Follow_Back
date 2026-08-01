import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Working } from "../../src/ui/Working";

describe("Working (§7.2)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing before the 150ms reveal delay", () => {
    vi.useFakeTimers();
    const { container } = render(<Working />);
    act(() => {
      vi.advanceTimersByTime(149);
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the indeterminate status after the delay, with no percentage", () => {
    vi.useFakeTimers();
    render(<Working />);
    act(() => {
      vi.advanceTimersByTime(150);
    });
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Reading your export…");
    expect(status.textContent).not.toMatch(/%/);
  });
});
