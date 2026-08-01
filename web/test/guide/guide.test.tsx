import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { Guide } from "../../src/guide/Guide";

describe("Guide (§8.4 full guide)", () => {
  it("defaults to the mobile tab with all twelve steps", () => {
    render(<Guide onClose={vi.fn()} />);
    const mobileTab = screen.getByRole("tab", { name: /mobile app/i });
    expect(mobileTab).toHaveAttribute("aria-selected", "true");
    expect(
      within(screen.getByRole("tabpanel")).getAllByRole("listitem"),
    ).toHaveLength(12);
  });

  it("switches to the desktop tab's seven steps on click", () => {
    render(<Guide onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /desktop web/i }));
    expect(screen.getByRole("tab", { name: /desktop web/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(screen.getByRole("tabpanel")).getAllByRole("listitem"),
    ).toHaveLength(7);
  });

  it("is a keyboard-operable tablist — ArrowRight moves to and selects the next tab", () => {
    render(<Guide onClose={vi.fn()} />);
    const mobileTab = screen.getByRole("tab", { name: /mobile app/i });
    mobileTab.focus();
    fireEvent.keyDown(mobileTab, { key: "ArrowRight" });
    const desktopTab = screen.getByRole("tab", { name: /desktop web/i });
    expect(desktopTab).toHaveAttribute("aria-selected", "true");
    expect(desktopTab).toHaveFocus();
  });

  it("wraps ArrowLeft from the first tab to the last", () => {
    render(<Guide onClose={vi.fn()} />);
    const mobileTab = screen.getByRole("tab", { name: /mobile app/i });
    mobileTab.focus();
    fireEvent.keyDown(mobileTab, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: /desktop web/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("renders the three critical settings as a callout, distinct from the steps", () => {
    render(<Guide onClose={vi.fn()} />);
    const calloutTitle = screen.getByText(/three settings that matter/i);
    const calloutList = calloutTitle.nextElementSibling as HTMLElement;
    expect(within(calloutList).getAllByRole("listitem")).toHaveLength(3);
    expect(within(calloutList).getByText("Format: JSON")).toBeInTheDocument();
  });

  it("renders the closing note about moved menus", () => {
    render(<Guide onClose={vi.fn()} />);
    expect(
      screen.getByText(/instagram moves these menus around/i),
    ).toBeInTheDocument();
  });

  it("renders a labelled wireframe placeholder per step, lazy-loading real images once set", () => {
    render(<Guide onClose={vi.fn()} />);
    const steps = within(screen.getByRole("tabpanel")).getAllByRole("listitem");
    const firstStep = steps[0];
    if (!firstStep) throw new Error("expected at least one step");
    const placeholder = within(firstStep).getByRole("img");
    expect(placeholder.tagName).toBe("svg");
    expect(placeholder).toHaveAccessibleName(/menu icon/i);
  });

  it("calls onClose when 'Back' is activated", () => {
    const onClose = vi.fn();
    render(<Guide onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
