import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./ThemeProvider";

function ThemeHarness() {
  const { mode, resolvedTheme, setMode } = useTheme();
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button type="button" onClick={() => setMode("dark")}>
        Set Dark
      </button>
      <button type="button" onClick={() => setMode("light")}>
        Set Light
      </button>
      <button type="button" onClick={() => setMode("system")}>
        Set System
      </button>
    </div>
  );
}

describe("ThemeProvider", () => {
  let changeListeners: Array<(event: MediaQueryListEvent) => void> = [];
  let systemMatchesDark = false;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    changeListeners = [];
    systemMatchesDark = false;

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: systemMatchesDark,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: (_event: string, listener: (e: MediaQueryListEvent) => void) => {
          changeListeners.push(listener);
        },
        removeEventListener: (_event: string, listener: (e: MediaQueryListEvent) => void) => {
          changeListeners = changeListeners.filter((item) => item !== listener);
        },
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("persists dark and light mode to localStorage and toggles .dark class", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("mode")).toHaveTextContent("system");
    expect(document.documentElement).not.toHaveClass("dark");

    await user.click(screen.getByRole("button", { name: "Set Dark" }));
    expect(window.localStorage.getItem("notifyeer-theme")).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");

    await user.click(screen.getByRole("button", { name: "Set Light" }));
    expect(window.localStorage.getItem("notifyeer-theme")).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
  });

  it("falls back to system when stored value is invalid and responds to OS theme changes", () => {
    window.localStorage.setItem("notifyeer-theme", "invalid-theme");

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("mode")).toHaveTextContent("system");
    expect(document.documentElement).not.toHaveClass("dark");

    act(() => {
      for (const listener of changeListeners) {
        listener({ matches: true } as MediaQueryListEvent);
      }
    });

    expect(document.documentElement).toHaveClass("dark");
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
  });
});
