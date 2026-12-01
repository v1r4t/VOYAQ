import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SquadCard } from "@/features/dashboard/components/SquadCard";
import type { Squad } from "@/types/squad";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function makeSquad(overrides: Partial<Squad> = {}): Squad {
  return {
    id: "squad-1",
    name: "Goa Crew",
    inviteCode: "goa-trip",
    createdBy: "me",
    destinations: ["Goa", "Manali"],
    members: [
      { id: "me", name: "You", initial: "Y", color: "bg-accent", verified: true, joinedAt: "2026-01-01" },
    ],
    memberLimit: 8,
    votes: [],
    budgetPerPerson: 5000,
    budgetPreferences: [],
    dateProposals: [],
    polls: [],
    status: "planning",
    createdAt: "2026-01-01",
    ...overrides,
  };
}

describe("SquadCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders squad name and destination", () => {
    render(<SquadCard squad={makeSquad()} memberId="me" />);
    expect(screen.getByText("Goa Crew")).toBeInTheDocument();
    expect(screen.getByText("Goa")).toBeInTheDocument();
  });

  it("shows the derived status badge", () => {
    render(<SquadCard squad={makeSquad({ destinations: [] })} memberId="me" />);
    expect(screen.getByText("Planning")).toBeInTheDocument();
  });

  it("shows Voting once destinations exist", () => {
    render(<SquadCard squad={makeSquad()} memberId="me" />);
    expect(screen.getByText("Voting")).toBeInTheDocument();
  });

  it("shows the booked badge for an explicit trip state", () => {
    render(<SquadCard squad={makeSquad({ status: "booked" })} memberId="me" />);
    expect(screen.getByText("Booked")).toBeInTheDocument();
  });

  it("links to the workspace while planning", () => {
    render(<SquadCard squad={makeSquad()} memberId="me" />);
    expect(screen.getByRole("link", { name: /Open Goa Crew/ })).toHaveAttribute(
      "href",
      "/workspace/squad-1",
    );
  });

  it("links to the trip once every decision is locked", () => {
    const squad = makeSquad({
      lockedDestination: "Goa",
      lockedBudget: 5000,
      lockedDates: { start: "2026-02-01", end: "2026-02-05" },
    });
    render(<SquadCard squad={squad} memberId="me" />);
    expect(screen.getByRole("link", { name: /Open Goa Crew/ })).toHaveAttribute(
      "href",
      "/trip/squad-1",
    );
    expect(screen.getByText("Ready")).toBeInTheDocument();
  });

  it("shows member count", () => {
    render(<SquadCard squad={makeSquad()} memberId="me" />);
    expect(screen.getByText("1 / 8")).toBeInTheDocument();
  });
});
