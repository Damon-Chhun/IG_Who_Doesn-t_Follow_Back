import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Idle } from "../../src/ui/Idle";

describe("Idle (§7.2, §7.6)", () => {
  it("renders a labelled, focusable file input as the drop target", () => {
    render(<Idle onFileSelected={vi.fn()} />);
    const input: HTMLElement = screen.getByLabelText(
      /choose your export \.zip/i,
    );
    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("type", "file");
  });
});
