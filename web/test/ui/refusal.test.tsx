import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Refusal } from "../../src/ui/Refusal";
import { notAZip, htmlExport } from "../../src/parse/failures";

describe("Refusal (§7.5)", () => {
  it("is the only thing on screen: role=alert, canonical title/body/fix", () => {
    const failure = notAZip("notes.txt", 12_000);
    render(<Refusal failure={failure} onReset={vi.fn()} />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(failure.title);
    expect(alert).toHaveTextContent(failure.body);
    expect(alert).toHaveTextContent(failure.fix);
    expect(alert).toHaveTextContent(failure.detail!);
  });

  it("calls onReset from 'Choose a different file'", () => {
    const onReset = vi.fn();
    render(
      <Refusal failure={notAZip("notes.txt", 12_000)} onReset={onReset} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /choose a different file/i }),
    );
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("hides 'See export instructions' when showGuideLink is false", () => {
    render(
      <Refusal failure={notAZip("notes.txt", 12_000)} onReset={vi.fn()} />,
    );
    expect(
      screen.queryByRole("link", { name: /see export instructions/i }),
    ).not.toBeInTheDocument();
  });

  it("shows 'See export instructions' linking to #how-to-export when showGuideLink is true", () => {
    const failure = htmlExport(
      "connections/followers_and_following/following.html",
    );
    render(<Refusal failure={failure} onReset={vi.fn()} />);
    const link = screen.getByRole("link", { name: /see export instructions/i });
    expect(link).toHaveAttribute("href", "#how-to-export");
  });
});
