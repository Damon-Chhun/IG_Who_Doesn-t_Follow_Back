import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { GuideText } from "../../src/guide/GuideText";

describe("GuideText (markdown-lite)", () => {
  it("renders **bold** as strong", () => {
    render(<GuideText text="Tap **Next**." />);
    expect(screen.getByText("Next").tagName).toBe("STRONG");
  });

  it("renders *italic* as em", () => {
    render(<GuideText text="under *Meta*." />);
    expect(screen.getByText("Meta").tagName).toBe("EM");
  });

  it("renders `code` spans as code", () => {
    render(<GuideText text="the `.zip` file" />);
    expect(screen.getByText(".zip").tagName).toBe("CODE");
  });

  it("preserves plain text around the markup", () => {
    render(
      <p data-testid="target">
        <GuideText text="Tap **Next** to continue." />
      </p>,
    );
    expect(screen.getByTestId("target")).toHaveTextContent(
      "Tap Next to continue.",
    );
  });
});
