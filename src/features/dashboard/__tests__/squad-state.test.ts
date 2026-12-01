import { describe, it, expect } from "vitest";
import {
  getNextAction,
  getSquadHref,
  getSquadPhase,
} from "@/features/dashboard/lib/squad-state";
import type { Squad } from "@/types/squad";

function makeSquad(overrides: Partial<Squad> = {}): Squad {
  return {
    id: "squad-1",
    name: "Goa Crew",
    inviteCode: "goa-trip",
    createdBy: "me",
    destinations: [],
    members: [
      { id: "me", name: "You", initial: "Y", color: "bg-accent", verified: true, joinedAt: "2026-01-01" },
      { id: "r1", name: "Rahul", initial: "R", color: "bg-red", verified: true, joinedAt: "2026-01-01" },
    ],
    memberLimit: 8,
    votes: [],
    budgetPerPerson: 0,
    budgetPreferences: [],
    dateProposals: [],
    polls: [],
    status: "planning",
    createdAt: "2026-01-01",
    ...overrides,
  };
}

describe("getSquadPhase", () => {
  it("is planning with no activity", () => {
    expect(getSquadPhase(makeSquad())).toBe("planning");
  });

  it("is voting once a destination exists", () => {
    expect(getSquadPhase(makeSquad({ destinations: ["Goa"] }))).toBe("voting");
  });

  it("is ready when destination, budget and dates are locked", () => {
    const squad = makeSquad({
      destinations: ["Goa"],
      lockedDestination: "Goa",
      lockedBudget: 5000,
      lockedDates: { start: "2026-02-01", end: "2026-02-05" },
    });
    expect(getSquadPhase(squad)).toBe("ready");
  });

  it("keeps explicit trip states even when locks are missing", () => {
    expect(getSquadPhase(makeSquad({ status: "booked" }))).toBe("booked");
    expect(getSquadPhase(makeSquad({ status: "cancelled" }))).toBe("cancelled");
  });
});

describe("getSquadHref", () => {
  it("opens the workspace while planning", () => {
    expect(getSquadHref(makeSquad())).toBe("/workspace/squad-1");
  });

  it("opens the trip once everything is locked", () => {
    const squad = makeSquad({
      lockedDestination: "Goa",
      lockedBudget: 5000,
      lockedDates: { start: "2026-02-01", end: "2026-02-05" },
    });
    expect(getSquadHref(squad)).toBe("/trip/squad-1");
  });
});

describe("getNextAction", () => {
  it("asks for destinations first", () => {
    expect(getNextAction(makeSquad(), "me")).toMatchObject({
      tab: "destinations",
      tone: "action",
    });
  });

  it("asks the member to vote after destinations exist", () => {
    expect(
      getNextAction(makeSquad({ destinations: ["Goa"] }), "me").label,
    ).toBe("Cast your destination vote");
  });

  it("asks for a budget after voting", () => {
    const squad = makeSquad({
      destinations: ["Goa"],
      votes: [{ memberId: "me", destination: "Goa" }],
    });
    expect(getNextAction(squad, "me").tab).toBe("budget");
  });

  it("asks for dates after a budget is set", () => {
    const squad = makeSquad({
      destinations: ["Goa"],
      votes: [{ memberId: "me", destination: "Goa" }],
      budgetPreferences: [{ memberId: "me", amount: 5000 }],
    });
    expect(getNextAction(squad, "me").label).toBe("Propose travel dates");
  });

  it("asks for a date vote once proposals exist", () => {
    const squad = makeSquad({
      destinations: ["Goa"],
      votes: [{ memberId: "me", destination: "Goa" }],
      budgetPreferences: [{ memberId: "me", amount: 5000 }],
      dateProposals: [
        {
          id: "p1",
          startDate: "2026-02-01",
          endDate: "2026-02-05",
          proposedBy: "r1",
          votes: ["r1"],
          createdAt: "2026-01-01",
        },
      ],
    });
    expect(getNextAction(squad, "me").label).toBe("Vote on dates");
  });

  it("says trip ready when everything is locked", () => {
    const squad = makeSquad({
      lockedDestination: "Goa",
      lockedBudget: 5000,
      lockedDates: { start: "2026-02-01", end: "2026-02-05" },
    });
    expect(getNextAction(squad, "me").tone).toBe("ready");
  });
});
