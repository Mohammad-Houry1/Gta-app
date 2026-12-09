import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CrewApp from "../components/crew/CrewApp";

vi.mock("../components/crew/LiveCrewMap", () => ({
  default: function TestMap({ picker, onWaypointChange, waypoint }) {
    return picker ? (
      <button type="button" onClick={() => onWaypointChange([35.5004, 33.8882])}>
        Drop test pin
      </button>
    ) : (
      <output aria-label="Map coordinates">{waypoint?.join(", ")}</output>
    );
  },
}));

afterEach(cleanup);

describe("Crew Link", () => {
  it("opens the crew screen and switches screens from the app navigation", () => {
    render(<CrewApp />);

    expect(screen.getByRole("heading", { name: "The Crew", level: 1 })).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(navigation).getByRole("button", { name: "Missions" })).toBeInTheDocument();
    expect(within(navigation).getByRole("button", { name: "Progress" })).toBeInTheDocument();
    const settings = within(screen.getByRole("banner")).getByRole("button", { name: "Settings" });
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
    expect(screen.getByRole("status")).toHaveTextContent(/MISSION ACCEPTED/);
    fireEvent.click(screen.getByRole("button", { name: "Missions" }));

    expect(screen.getByRole("button", { name: /^complete$/i })).toBeInTheDocument();
  });

  it("reopens a mission's exact waypoint, including after replay", () => {
    render(<CrewApp />);
    fireEvent.click(screen.getByRole("button", { name: "Missions", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: /new mission/i }));

    const form = within(screen.getByRole("dialog", { name: "New mission" }));
    fireEvent.change(form.getByLabelText("Mission title"), { target: { value: "Coffee run" } });
    fireEvent.change(form.getByLabelText("The plan"), { target: { value: "Meet after work." } });
    fireEvent.change(form.getByLabelText("When"), { target: { value: "2026-12-12T19:30" } });
    fireEvent.change(form.getByLabelText("Meetup spot"), { target: { value: "Corner café" } });
    fireEvent.click(form.getByRole("button", { name: "Pick on map" }));
    fireEvent.click(form.getByRole("button", { name: "Drop test pin" }));
    fireEvent.click(form.getByRole("button", { name: "Use this waypoint" }));
    expect(form.getByLabelText("Mission title")).toHaveValue("Coffee run");
    fireEvent.click(form.getByRole("button", { name: "Create mission" }));

    function openWaypoint() {
      fireEvent.click(screen.getByRole("button", { name: "Open waypoint for Coffee run" }));
      expect(screen.getByRole("heading", { name: "Corner café" })).toBeInTheDocument();
      expect(screen.getByLabelText("Map coordinates")).toHaveTextContent("35.5004, 33.8882");
      fireEvent.click(screen.getByRole("button", { name: "Missions", exact: true }));
    }

    openWaypoint();
    const mission = within(screen.getByRole("heading", { name: "Coffee run" }).closest("article"));
    fireEvent.click(mission.getByRole("button", { name: "ACCEPT" }));
    fireEvent.click(mission.getByRole("button", { name: "COMPLETE" }));
    expect(screen.getByRole("status")).toHaveTextContent(/MISSION PASSED/);

    fireEvent.click(screen.getByRole("button", { name: "History" }));
    fireEvent.click(screen.getByRole("button", { name: "Replay Coffee run" }));
    openWaypoint();
  });

  it("checks the invite code before applying a registered demo profile", () => {
    render(<CrewApp />);
    fireEvent.click(screen.getByRole("button", { name: "Your profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign in or register" }));
    const account = within(screen.getByRole("dialog", { name: "Private crew account preview" }));
    fireEvent.click(account.getByRole("button", { name: "Register" }));
    const fields = {
      "Display name": "Nour",
      Email: "nour@example.com",
      "Create test password": "sample123",
      "Confirm test password": "sample123",
      "Crew invite code": "WRONG",
    };
    for (const [label, value] of Object.entries(fields)) {
      fireEvent.change(account.getByLabelText(label), { target: { value } });
    }
    const submit = account.getByRole("button", { name: "Create demo profile" });
    fireEvent.click(submit);
    expect(account.getByRole("alert")).toHaveTextContent("Enter the crew invite code");

    fireEvent.change(account.getByLabelText("Crew invite code"), {
      target: { value: "dayones-04" },
    });
    fireEvent.click(submit);
    expect(screen.getByRole("button", { name: /Nour You Available/i })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/DEMO PROFILE\s*Nour/);

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("button", { name: "Sign in or register" })).toBeInTheDocument();
  });

  it("applies the relationship reward once", () => {
    render(<CrewApp />);
    const favor = screen.getByRole("button", { name: /pick up his usual order/i });
    fireEvent.click(favor);
    fireEvent.click(screen.getByRole("button", { name: /^complete favor$/i }));
    expect(screen.getByRole("button", { name: /Karim.*83%/i })).toBeInTheDocument();

    fireEvent.click(favor);
    expect(screen.getByRole("button", { name: /^favor completed$/i })).toBeDisabled();
  });

  it("offers the home screen install when the browser allows it", async () => {
    render(<CrewApp />);
    expect(screen.queryByRole("region", { name: "Add to Home Screen" })).not.toBeInTheDocument();

    const offer = new Event("beforeinstallprompt", { cancelable: true });
    offer.prompt = vi.fn();
    offer.userChoice = Promise.resolve({ outcome: "accepted" });
    act(() => window.dispatchEvent(offer));
    fireEvent.click(screen.getByRole("button", { name: "Install" }));

    expect(offer.prompt).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Add to Home Screen" })).not.toBeInTheDocument(),
    );
  });
});
