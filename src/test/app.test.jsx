import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { playerLevel } from "../components/crew/data";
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

const auth = vi.hoisted(() => ({
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
  signUp: vi.fn(async () => ({ data: { session: {} }, error: null })),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}));
const rpc = vi.hoisted(() =>
  vi.fn(async (name, args = {}) => ({
    data:
      name === "name_is_free" ? args.display_name !== "Karim" : args.invite_code === "CREW-GOOD",
  })),
);

const upsert = vi.hoisted(() => vi.fn(async () => ({ error: null })));
const missionRows = vi.hoisted(() => [
  {
    id: "m1",
    title: "Shawarma at midnight",
    description: "Whoever is awake.",
    starts_at: "2026-12-12T22:00:00Z",
    location: "Barbar, Hamra",
    waypoint_lng: null,
    waypoint_lat: null,
    stars: 2,
    type: "SIDE MISSION",
    state: "active",
    mission_responses: [{ user_id: "u2", status: "accepted" }],
  },
  {
    id: "m2",
    title: "Corniche walk",
    description: "Started an hour ago.",
    starts_at: new Date(Date.now() - 3600000).toISOString(),
    location: "Corniche",
    waypoint_lng: null,
    waypoint_lat: null,
    stars: 1,
    type: "SIDE MISSION",
    state: "active",
    mission_responses: [],
    mission_checkins: [{ user_id: "u2", checked_in_at: new Date().toISOString() }],
  },
]);
// Rami did Hamoudi a favor and says it's done; one earlier favor gave the pair +5.
const tableRows = vi.hoisted(() => ({
  favors: [
    {
      id: "f1",
      created_by: "u2",
      for_user: "u1",
      title: "Bring the charger",
      details: "",
      state: "done",
    },
  ],
  relationship_events: [
    { id: 1, user_a: "u1", user_b: "u2", amount: 5, reason: "favor", mission_id: null },
  ],
}));
// Just enough of the Supabase client for the missions, favors and ledgers.
const from = vi.hoisted(() => (table) => {
  const data = table === "missions" ? missionRows : (tableRows[table] ?? []);
  return {
    select: () => ({
      neq: () => ({ order: async () => ({ data }) }),
      // The ledgers are read without filters.
      then: (resolve) => resolve({ data }),
    }),
    upsert,
    delete: () => ({ eq: async () => ({ error: null }) }),
  };
});
const realtime = vi.hoisted(() => ({
  channel: () => ({
    on() {
      return this;
    },
    subscribe() {
      return this;
    },
  }),
  removeChannel() {},
}));

vi.mock("../components/crew/supabase", () => ({
  supabase: { auth, rpc, from, ...realtime },
  profileName: async () => "Nour",
  crewMembers: async () => [
    { id: "u1", name: "Hamoudi", is_admin: true },
    { id: "u2", name: "Rami", is_admin: false },
  ],
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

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
    expect(screen.getByText("GPS is off and your position is hidden.")).toBeInTheDocument();

    const preview = screen.getByRole("button", { name: "Preview mission alert" });
    fireEvent.click(preview);
    expect(screen.getByRole("status")).toHaveTextContent("MISSION INVITE");
    fireEvent.click(screen.getByRole("switch", { name: "Mission notifications" }));
    expect(preview).toBeDisabled();
    // Settings are remembered after a reload.
    expect(localStorage.getItem("crew-link:ghost")).toBe("true");
    expect(screen.queryByRole("switch", { name: "Crew proximity alerts" })).not.toBeInTheDocument();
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

  it("checks the invite code with the server before creating the account", async () => {
    render(<CrewApp />);
    fireEvent.click(screen.getByRole("button", { name: "Your profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign in or register" }));
    const account = within(screen.getByRole("dialog", { name: "Crew account" }));
    fireEvent.click(account.getByRole("button", { name: "Register" }));
    const fields = {
      Nickname: "Nour",
      Email: "nour@example.com",
      "New password": "sample123",
      "Confirm password": "sample123",
      "Crew invite code": "WRONG",
    };
    for (const [label, value] of Object.entries(fields)) {
      fireEvent.change(account.getByLabelText(label), { target: { value } });
    }
    const password = account.getByLabelText("New password");
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(account.getAllByRole("button", { name: "Show password" })[0]);
    expect(password).toHaveAttribute("type", "text");

    const submit = account.getByRole("button", { name: "Join crew" });
    fireEvent.change(account.getByLabelText("Nickname"), { target: { value: "Karim" } });
    fireEvent.click(submit);
    expect(await account.findByRole("alert")).toHaveTextContent('"Karim" is taken');

    fireEvent.change(account.getByLabelText("Nickname"), { target: { value: "Nour" } });
    fireEvent.click(submit);
    expect(await account.findByText(/invite code is wrong/)).toBeInTheDocument();
    expect(auth.signUp).not.toHaveBeenCalled();

    fireEvent.change(account.getByLabelText("Crew invite code"), {
      target: { value: "crew-good" },
    });
    fireEvent.click(submit);
    expect(await screen.findByRole("button", { name: /Nour You Available/i })).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "nour@example.com",
      password: "sample123",
      options: {
        data: { name: "Nour", invite_code: "CREW-GOOD" },
        emailRedirectTo: window.location.origin,
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.signOut).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign in or register" })).toBeInTheDocument();
  });

  it("asks a new member to confirm their email when the server requires it", async () => {
    auth.signUp.mockResolvedValueOnce({ data: { session: null }, error: null });
    render(<CrewApp />);
    fireEvent.click(screen.getByRole("button", { name: "Your profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign in or register" }));
    const account = within(screen.getByRole("dialog", { name: "Crew account" }));
    fireEvent.click(account.getByRole("button", { name: "Register" }));
    const fields = {
      Nickname: "Rami",
      Email: "rami@example.com",
      "New password": "sample123",
      "Confirm password": "sample123",
      "Crew invite code": "CREW-GOOD",
    };
    for (const [label, value] of Object.entries(fields)) {
      fireEvent.change(account.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(account.getByRole("button", { name: "Join crew" }));
    expect(await account.findByText(/Check rami@example.com/)).toBeInTheDocument();
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent(/CHECK YOUR EMAIL/);
    const modes = within(account.getByRole("group", { name: "Account action" }));
    expect(modes.getByRole("button", { name: "Sign in" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the real crew once signed in", async () => {
    auth.onAuthStateChange.mockImplementationOnce((callback) => {
      callback("INITIAL_SESSION", { user: { id: "u1" } });
      return { data: { subscription: { unsubscribe() {} } } };
    });
    render(<CrewApp />);
    expect(
      await screen.findByRole("button", { name: /Hamoudi You Crew admin/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Rami Crew member/ })).toBeInTheDocument();
    expect(screen.getByText("2 / 6 in crew")).toBeInTheDocument();
    expect(screen.getByText("Rank 01")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sarah/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Karim will appreciate this")).not.toBeInTheDocument();
    expect(screen.queryByText("Jad is 4.2 km away.")).not.toBeInTheDocument();

    const mission = within(
      (await screen.findByRole("heading", { name: "Shawarma at midnight" })).closest("article"),
    );
    expect(mission.getByText("1/2")).toBeInTheDocument();
    fireEvent.click(mission.getByRole("button", { name: "ACCEPT" }));
    await waitFor(() =>
      expect(upsert).toHaveBeenCalledWith(
        expect.objectContaining({ mission_id: "m1", user_id: "u1", status: "accepted" }),
      ),
    );

    // Rami's favor: you confirm it, and your score with Rami is 55.
    fireEvent.click(screen.getByRole("button", { name: "CONFIRM · +5" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("confirm_favor", { p_favor: "f1" }));
    expect(screen.getByText("Rami says it's done")).toBeInTheDocument();

    // A mission that already started: Rami is there, so you check in.
    fireEvent.click(screen.getByRole("button", { name: "Missions", exact: true }));
    const started = within(
      screen.getByRole("heading", { name: "Corniche walk" }).closest("article"),
    );
    expect(started.getByText("Here: Rami")).toBeInTheDocument();
    fireEvent.click(started.getByRole("button", { name: "I'M HERE" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("check_in", { p_mission: "m2" }));
    fireEvent.click(screen.getByRole("button", { name: "History" }));
    expect(screen.getByRole("heading", { name: "No passed missions yet" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Active" }));

    // Map tab: no sample spots for a real crew, and Meet up here opens a mission.
    fireEvent.click(screen.getByRole("button", { name: "Map", exact: true }));
    expect(screen.getByRole("heading", { name: "No spot yet" })).toBeInTheDocument();
    expect(screen.queryByText("Furn Beaino")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /MEET UP HERE/ }));
    expect(await screen.findByRole("textbox", { name: "Meetup spot" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));

    // Progress: real counts, no sample numbers, and no Radio tab.
    fireEvent.click(screen.getByRole("button", { name: "Progress", exact: true }));
    expect(
      screen.getByText("Passed missions show here with the XP they earned."),
    ).toBeInTheDocument();
    expect(screen.queryByText("342 km")).not.toBeInTheDocument();
    // Rami checked in an hour after the Corniche walk started.
    expect(screen.getByRole("heading", { name: "ALWAYS LATE" }).parentElement).toHaveTextContent(
      "RAMI",
    );
    expect(screen.queryByRole("button", { name: "Radio", exact: true })).not.toBeInTheDocument();

    // Rami's profile: your real score together, and a favor to start.
    fireEvent.click(screen.getByRole("button", { name: "Crew", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: /Rami/ }));
    expect(screen.getByRole("progressbar", { name: "Relationship" })).toHaveValue(55);
    expect(screen.getByText("LEVEL 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Do Rami a favor" }));
    expect(screen.getByRole("heading", { name: "A favor for Rami" })).toBeInTheDocument();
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

  it("levels players up at 500 × n more XP each level", () => {
    expect(playerLevel(0)).toEqual({ level: 1, xp: 0, next: 500 });
    expect(playerLevel(499).level).toBe(1);
    expect(playerLevel(500)).toEqual({ level: 2, xp: 0, next: 1000 });
    expect(playerLevel(22500).level).toBe(10);
  });
});
