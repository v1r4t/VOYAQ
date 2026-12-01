import { describe, it, expect } from "vitest";
import { mapRowToSquad } from "@/lib/repositories/squad";

function memberRow(overrides: Record<string, unknown> = {}) {
  return {
    profile_id: "11111111-1111-1111-1111-111111111111",
    verified: true,
    joined_at: "2024-01-01T00:00:00.000Z",
    upi_id: "alice@upi",
    ...overrides,
  };
}

function squadRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Goa Trip",
    invite_code: "ABCDE",
    created_by: "33333333-3333-3333-3333-333333333333",
    member_limit: 8,
    status: "planning",
    created_at: "2024-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mapRowToSquad members", () => {
  it("maps name, initial, and color from nested profiles", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [
          memberRow({ profiles: { display_name: "Alice", avatar_color: "bg-peach" } }),
        ],
      }),
    );

    expect(squad.members[0]).toMatchObject({
      id: "11111111-1111-1111-1111-111111111111",
      name: "Alice",
      initial: "A",
      color: "bg-peach",
      verified: true,
      joinedAt: "2024-01-01T00:00:00.000Z",
      upiId: "alice@upi",
    });
  });

  it("prefers profiles.display_name over a legacy display_name on the member row", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [
          memberRow({ display_name: "Stale", profiles: { display_name: "Alice" } }),
        ],
      }),
    );

    expect(squad.members[0].name).toBe("Alice");
    expect(squad.members[0].initial).toBe("A");
  });

  it("falls back to Member/M/bg-accent when no profile data exists", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [memberRow()],
      }),
    );

    expect(squad.members[0]).toMatchObject({
      name: "Member",
      initial: "M",
      color: "bg-accent",
    });
  });

  it("falls back to Member/M when profiles.display_name is empty", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [memberRow({ profiles: { display_name: "", avatar_color: "bg-peach" } })],
      }),
    );

    expect(squad.members[0].name).toBe("Member");
    expect(squad.members[0].initial).toBe("M");
    expect(squad.members[0].color).toBe("bg-peach");
  });

  it("keeps avatar_color default when profile has none", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [memberRow({ profiles: { display_name: "Bob" } })],
      }),
    );

    expect(squad.members[0].color).toBe("bg-accent");
  });

  it("defaults verified to false and falls back joinedAt to now", () => {
    const squad = mapRowToSquad(
      squadRow({
        squad_members: [
          {
            profile_id: "44444444-4444-4444-4444-444444444444",
          },
        ],
      }),
    );

    expect(squad.members[0].verified).toBe(false);
    expect(squad.members[0].joinedAt).toBeTruthy();
  });

  it("returns an empty members array when squad_members is absent", () => {
    expect(mapRowToSquad(squadRow()).members).toEqual([]);
  });
});

describe("mapRowToSquad relational collections", () => {
  it("maps destinations to names", () => {
    const squad = mapRowToSquad(
      squadRow({ destinations: [{ name: "Goa" }, { name: "Manali" }] }),
    );

    expect(squad.destinations).toEqual(["Goa", "Manali"]);
  });

  it("maps destination_votes to memberId/destination pairs", () => {
    const squad = mapRowToSquad(
      squadRow({
        destination_votes: [{ member_id: "m1", destination: "Goa" }],
      }),
    );

    expect(squad.votes).toEqual([{ memberId: "m1", destination: "Goa" }]);
  });

  it("maps budget_preferences to memberId/amount pairs", () => {
    const squad = mapRowToSquad(
      squadRow({ budget_preferences: [{ member_id: "m1", amount: 5000 }] }),
    );

    expect(squad.budgetPreferences).toEqual([{ memberId: "m1", amount: 5000 }]);
  });

  it("maps relational date_proposals with an empty votes array", () => {
    const squad = mapRowToSquad(
      squadRow({
        date_proposals: [
          {
            id: "p1",
            start_date: "2024-02-01",
            end_date: "2024-02-05",
            proposed_by: "m1",
            created_at: "2024-01-01T00:00:00.000Z",
          },
        ],
      }),
    );

    expect(squad.dateProposals).toEqual([
      {
        id: "p1",
        startDate: "2024-02-01",
        endDate: "2024-02-05",
        proposedBy: "m1",
        votes: [],
        createdAt: "2024-01-01T00:00:00.000Z",
      },
    ]);
  });

  it("falls back to date_proposals_json when there are no relational rows", () => {
    const squad = mapRowToSquad(
      squadRow({
        date_proposals_json: JSON.stringify([
          { id: "p1", startDate: "2024-02-01", endDate: "2024-02-05", proposedBy: "m1", votes: ["m1"], createdAt: "2024-01-01T00:00:00.000Z" },
        ]),
        date_proposals: [],
      }),
    );

    expect(squad.dateProposals).toEqual([
      { id: "p1", startDate: "2024-02-01", endDate: "2024-02-05", proposedBy: "m1", votes: ["m1"], createdAt: "2024-01-01T00:00:00.000Z" },
    ]);
  });

  it("prefers normalized date proposals over legacy JSON", () => {
    const squad = mapRowToSquad(
      squadRow({
        date_proposals_json: JSON.stringify([
          { id: "old", startDate: "2024-01-01", endDate: "2024-01-02", proposedBy: "m1", votes: [], createdAt: "2024-01-01T00:00:00.000Z" },
        ]),
        date_proposals: [
          {
            id: "p1",
            start_date: "2024-02-01",
            end_date: "2024-02-05",
            proposed_by: "m1",
            date_proposal_votes: [{ member_id: "m2" }],
          },
        ],
      }),
    );

    expect(squad.dateProposals[0].id).toBe("p1");
    expect(squad.dateProposals[0].votes).toEqual(["m2"]);
  });

  it("maps relational polls with nested options and votes", () => {
    const squad = mapRowToSquad(
      squadRow({
        polls: [
          {
            id: "poll1",
            question: "Which city?",
            created_by: "m1",
            created_at: "2024-01-01T00:00:00.000Z",
            poll_options: [
              {
                id: "opt1",
                label: "Goa",
                poll_votes: [{ member_id: "m1" }, { member_id: "m2" }],
              },
            ],
          },
        ],
      }),
    );

    expect(squad.polls).toEqual([
      {
        id: "poll1",
        question: "Which city?",
        createdBy: "m1",
        createdAt: "2024-01-01T00:00:00.000Z",
        options: [{ id: "opt1", label: "Goa", votes: ["m1", "m2"] }],
      },
    ]);
  });

  it("falls back to polls_json when there are no relational rows", () => {
    const squad = mapRowToSquad(
      squadRow({
        polls_json: JSON.stringify([
          { id: "poll1", question: "Which city?", createdBy: "m1", createdAt: "2024-01-01T00:00:00.000Z", options: [{ id: "opt1", label: "Goa", votes: ["m1"] }] },
        ]),
        polls: [],
      }),
    );

    expect(squad.polls[0].options[0]).toEqual({ id: "opt1", label: "Goa", votes: ["m1"] });
  });

  it("prefers normalized polls over legacy JSON", () => {
    const squad = mapRowToSquad(
      squadRow({
        polls_json: JSON.stringify([
          { id: "old", question: "Old", createdBy: "m1", createdAt: "2024-01-01T00:00:00.000Z", options: [] },
        ]),
        polls: [
          {
            id: "poll1",
            question: "Which city?",
            created_by: "m1",
            created_at: "2024-01-01T00:00:00.000Z",
            poll_options: [
              { id: "opt1", label: "Goa", poll_votes: [{ member_id: "m2" }] },
            ],
          },
        ],
      }),
    );

    expect(squad.polls[0].id).toBe("poll1");
    expect(squad.polls[0].options[0].votes).toEqual(["m2"]);
  });
});

describe("mapRowToSquad scalar fields", () => {
  it("maps locked_dates from an object", () => {
    const dates = { start: "2024-02-01", end: "2024-02-05" };
    const squad = mapRowToSquad(squadRow({ locked_dates: dates }));

    expect(squad.lockedDates).toEqual(dates);
  });

  it("parses locked_dates from a JSON string", () => {
    const squad = mapRowToSquad(
      squadRow({ locked_dates: JSON.stringify({ start: "2024-02-01", end: "2024-02-05" }) }),
    );

    expect(squad.lockedDates).toEqual({ start: "2024-02-01", end: "2024-02-05" });
  });

  it("leaves lockedDates undefined when locked_dates is null", () => {
    expect(mapRowToSquad(squadRow({ locked_dates: null })).lockedDates).toBeUndefined();
  });

  it("keeps lockedBudget 0 as a locked value", () => {
    expect(mapRowToSquad(squadRow({ locked_budget: 0 })).lockedBudget).toBe(0);
  });

  it("coerces budget_per_person strings to numbers and NaN to 0", () => {
    expect(mapRowToSquad(squadRow({ budget_per_person: "5000.5" })).budgetPerPerson).toBe(5000.5);
    expect(mapRowToSquad(squadRow({ budget_per_person: null })).budgetPerPerson).toBe(0);
  });

  it("defaults memberLimit to 8 and status to planning", () => {
    const squad = mapRowToSquad(squadRow({ member_limit: undefined, status: undefined }));

    expect(squad.memberLimit).toBe(8);
    expect(squad.status).toBe("planning");
  });

  it("maps lockedDestination and always returns destination as undefined", () => {
    const squad = mapRowToSquad(squadRow({ locked_destination: "Goa" }));

    expect(squad.lockedDestination).toBe("Goa");
    expect(squad.destination).toBeUndefined();
  });
});
