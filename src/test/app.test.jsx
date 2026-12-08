import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CrewApp from "../components/crew/CrewApp";

afterEach(cleanup);

describe("Crew Link", () => {
  it("opens the crew screen and switches screens from the app navigation", () => {
    render(<CrewApp />);

    expect(screen.getByRole("heading", { name: "The Crew", level: 1 })).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    const settings = within(navigation).getByRole("button", { name: "Settings" });
    fireEvent.click(settings);

    expect(settings).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Settings", level: 1 })).toBeInTheDocument();
    const ghostMode = screen.getByRole("switch", { name: "Ghost mode" });
    fireEvent.click(ghostMode);
    expect(ghostMode).toBeChecked();
    expect(screen.getByText("Your pin is hidden on the demo map.")).toBeInTheDocument();

    const preview = screen.getByRole("button", { name: "Preview mission alert" });
    fireEvent.click(preview);
    expect(screen.getByRole("status")).toHaveTextContent("MISSION INVITE");
    fireEvent.click(screen.getByRole("switch", { name: "Mission notifications" }));
    expect(preview).toBeDisabled();
  });

  it("preserves mission actions when switching screens", () => {
    render(<CrewApp />);

    fireEvent.click(screen.getByRole("button", { name: /^accept$/i }));
    const result = screen.getByRole("dialog", { name: /mission accepted/i });
    fireEvent.click(within(result).getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Missions" }));

    expect(screen.getByRole("button", { name: /^complete$/i })).toBeInTheDocument();
  });
});
