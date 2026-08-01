import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AppShell } from "../src/ui/AppShell";

describe("AppShell", () => {
  it("names the app in a top-level heading", () => {
    render(<AppShell />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /doesn[’']t follow you back/i,
    );
  });

  it("renders its children inside the main landmark", () => {
    render(
      <AppShell>
        <p>slice goes here</p>
      </AppShell>,
    );
    expect(screen.getByRole("main")).toHaveTextContent("slice goes here");
  });
});
