import { createClient } from "@/services/supabase/client";
import type { Squad, SquadMember, DestinationVote, BudgetPreference, DateProposal, Poll } from "@/types/squad";

const PENDING_KEY = "voyaq_pending_mutations";
const CACHE_KEY = "voyaq_squads_v1";
const MAX_QUEUE = 50;

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

interface PendingMutation {
  id: string;
  type: string;
  payload: unknown;
  createdAt: string;
  retryCount: number;
}

export interface SquadUpdateResult {
  data?: Squad;
  conflict?: { serverState: Squad };
  error?: string;
}

export interface SquadEvent {
  id: string;
  squadId: string;
  actorId: string | null;
  kind: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface InvitePreview {
  id: string;
  name: string;
  destination: string | null;
  memberCount: number;
  memberLimit: number;
  alreadyMember: boolean;
  full: boolean;
}

function loadQueue(): PendingMutation[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveQueue(queue: PendingMutation[]) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(queue));
  } catch {
    // quota
  }
}

function loadCachedSquads(): Squad[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCachedSquads(squads: Squad[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(squads));
  } catch {
    // quota
  }
}

export class SquadRepository {
  private supabase = createClient();

  async fetchUserSquads(userId: string): Promise<{ data: Squad[]; fromCache: boolean }> {
    const isRealUser = isUuid(userId);
    const cached = loadCachedSquads();

    if (cached.length > 0) {
      if (isRealUser) {
        this.fetchFromSupabase(userId)
          .then((server) => {
            saveCachedSquads(server);
          })
          .catch(() => {
            // Network failure — keep the stale cache.
          });
      }
      return { data: cached, fromCache: true };
    }

    if (!isRealUser) {
      return { data: [], fromCache: false };
    }

    const server = await this.fetchFromSupabase(userId);
    saveCachedSquads(server);
    return { data: server, fromCache: false };
  }

  /** Network-only refresh for the background revalidation after a cache hit. */
  async fetchUserSquadsFresh(userId: string): Promise<Squad[]> {
    if (!isUuid(userId)) return loadCachedSquads();
    const server = await this.fetchFromSupabase(userId);
    saveCachedSquads(server);
    return server;
  }

  private async fetchFromSupabase(userId: string): Promise<Squad[]> {
    const [createdResult, memberResult] = await Promise.all([
      this.supabase
        .from("squads")
        .select("id")
        .eq("created_by", userId),
      this.supabase
        .from("squad_members")
        .select("squad_id")
        .eq("profile_id", userId),
    ]);

    if (createdResult.error) throw new Error(createdResult.error.message);
    if (memberResult.error) throw new Error(memberResult.error.message);

    const ids = [
      ...new Set([
        ...(createdResult.data ?? []).map((r) => r.id),
        ...(memberResult.data ?? []).map((r) => r.squad_id),
      ]),
    ];

    if (ids.length === 0) return [];

    const { data: rows, error } = await this.supabase
      .from("squads")
      .select("*, squad_members(*, profiles(display_name, avatar_color)), destinations(*), destination_votes(*), budget_preferences(*), date_proposals(*, date_proposal_votes(member_id)), polls(*, poll_options(*, poll_votes(*)))")
      .in("id", ids);

    if (error) throw new Error(error.message);
    return rows ? rows.map(mapRowToSquad) : [];
  }

  async fetchSquad(id: string): Promise<Squad | null> {
    const cached = loadCachedSquads().find((s) => s.id === id);
    if (!isUuid(id)) {
      return cached ?? null;
    }
    if (cached) {
      Promise.resolve(
        this.supabase
          .from("squads")
          .select("*, squad_members(*, profiles(display_name, avatar_color)), destinations(*), destination_votes(*), budget_preferences(*), date_proposals(*, date_proposal_votes(member_id)), polls(*, poll_options(*, poll_votes(*)))")
          .eq("id", id)
          .single(),
      )
        .then(({ data }) => {
          if (data) {
            const mapped = mapRowToSquad(data);
            saveCachedSquads(loadCachedSquads().map((s) => (s.id === id ? mapped : s)));
          }
        })
        .catch(() => {
          // Network failure — keep the stale cache.
        });
      return cached;
    }

    const { data: row, error } = await this.supabase
      .from("squads")
      .select("*, squad_members(*, profiles(display_name, avatar_color)), destinations(*), destination_votes(*), budget_preferences(*), date_proposals(*, date_proposal_votes(member_id)), polls(*, poll_options(*, poll_votes(*)))")
      .eq("id", id)
      .single();

    if (error) return null;
    const mapped = mapRowToSquad(row);
    const all = loadCachedSquads();
    const idx = all.findIndex((s) => s.id === id);
    if (idx >= 0) all[idx] = mapped;
    else all.push(mapped);
    saveCachedSquads(all);
    return mapped;
  }

  /** Network-only fetch used after writes and realtime events. */
  async fetchSquadFresh(id: string): Promise<Squad | null> {
    if (!isUuid(id)) {
      return loadCachedSquads().find((s) => s.id === id) ?? null;
    }

    const { data: row, error } = await this.supabase
      .from("squads")
      .select("*, squad_members(*, profiles(display_name, avatar_color)), destinations(*), destination_votes(*), budget_preferences(*), date_proposals(*, date_proposal_votes(member_id)), polls(*, poll_options(*, poll_votes(*)))")
      .eq("id", id)
      .single();

    if (error || !row) return null;
    const mapped = mapRowToSquad(row);
    const all = loadCachedSquads();
    const idx = all.findIndex((s) => s.id === id);
    if (idx >= 0) all[idx] = mapped;
    else all.push(mapped);
    saveCachedSquads(all);
    return mapped;
  }

  async getInvitePreview(code: string): Promise<InvitePreview | null> {
    const { data, error } = await this.supabase.rpc("get_invite_preview", {
      p_code: code,
    });
    if (error) throw new Error(error.message);
    if (!data) return null;

    const row = data as Record<string, unknown>;
    return {
      id: row.id as string,
      name: row.name as string,
      destination: (row.destination as string | null) ?? null,
      memberCount: Number(row.member_count ?? 0),
      memberLimit: Number(row.member_limit ?? 0),
      alreadyMember: Boolean(row.already_member),
      full: Boolean(row.full),
    };
  }

  /** Member-safe lock/unlock. Returns the server-derived squad phase. */
  async setDecision(
    squadId: string,
    kind: "destination" | "budget" | "dates",
    value: string | number | { start: string; end: string } | null,
  ): Promise<{ status?: string }> {
    if (!isUuid(squadId)) return {};
    const { data, error } = await this.supabase.rpc("set_squad_decision", {
      p_squad_id: squadId,
      p_kind: kind,
      p_value: value,
    });
    if (error) throw new Error(error.message);
    return (data as { status?: string } | null) ?? {};
  }

  async createSquad(input: {
    id: string;
    name: string;
    inviteCode: string;
    createdBy: string;
    memberLimit?: number;
  }): Promise<Squad> {
    if (!isUuid(input.createdBy)) {
      const squad: Squad = {
        id: input.id,
        name: input.name,
        inviteCode: input.inviteCode,
        createdBy: input.createdBy,
        memberLimit: input.memberLimit ?? 8,
        status: "planning",
        members: [],
        destinations: [],
        votes: [],
        budgetPerPerson: 0,
        budgetPreferences: [],
        dateProposals: [],
        polls: [],
        createdAt: new Date().toISOString(),
      };
      saveCachedSquads([...loadCachedSquads(), squad]);
      return squad;
    }

    const { data, error } = await this.supabase.rpc("create_squad", {
      p_id: input.id,
      p_name: input.name,
      p_invite_code: input.inviteCode,
      p_created_by: input.createdBy,
      p_member_limit: input.memberLimit ?? 8,
    });

    if (error) throw new Error(error.message);
    // The RPC generates the real uuid when p_id isn't a valid uuid — fetch by that.
    const squadId = (data as { id?: string } | null)?.id ?? input.id;
    const squad = await this.fetchSquad(squadId);
    if (!squad) throw new Error("Squad not found after creation");
    return squad;
  }

  async updateSquad(
    id: string,
    changes: Partial<Squad>,
    expectedVersion?: string,
    previous?: Squad,
  ): Promise<SquadUpdateResult> {
    if (!isUuid(id)) {
      const current = loadCachedSquads().find((s) => s.id === id);
      if (current) {
        const updated = { ...current, ...changes };
        saveCachedSquads(loadCachedSquads().map((s) => (s.id === id ? updated : s)));
        return { data: updated };
      }
      return { data: changes as Squad };
    }

    const prev =
      previous ?? loadCachedSquads().find((s) => s.id === id) ?? null;

    const dbChanges: Record<string, unknown> = {};

    // Only send scalars that actually changed. The caller passes a full squad on
    // every action, and re-sending status/name would make a member's poll vote
    // depend on the creator-only squads UPDATE policy.
    if (changes.name !== undefined && (!prev || changes.name !== prev.name)) {
      dbChanges.name = changes.name;
    }
    if (changes.inviteCode !== undefined && (!prev || changes.inviteCode !== prev.inviteCode)) {
      dbChanges.invite_code = changes.inviteCode;
    }
    if (changes.memberLimit !== undefined && (!prev || changes.memberLimit !== prev.memberLimit)) {
      dbChanges.member_limit = changes.memberLimit;
    }
    if (changes.status !== undefined && (!prev || changes.status !== prev.status)) {
      dbChanges.status = changes.status;
    }
    if (changes.budgetPerPerson !== undefined && (!prev || changes.budgetPerPerson !== prev.budgetPerPerson)) {
      dbChanges.budget_per_person = changes.budgetPerPerson;
    }

    let writeError: string | null = null;

    if (Object.keys(dbChanges).length > 0) {
      let query = this.supabase
        .from("squads")
        .update(dbChanges)
        .eq("id", id);

      if (expectedVersion) {
        query = query.eq("updated_at", expectedVersion);
      }

      const { error } = await query.select("updated_at").single();

      if (error) {
        if (error.code === "PGRST116" || (error as { details?: string }).details?.includes("0 rows")) {
          const serverState = await this.fetchSquadFresh(id);
          if (serverState) {
            return { conflict: { serverState } };
          }
        }
        writeError = error.message;
      }
    }

    if (!writeError && prev) {
      try {
        await this.persistSquadDiff(id, prev, changes);
      } catch (err) {
        writeError = err instanceof Error ? err.message : "Failed to save changes";
      }
    }

    const refetched = await this.fetchSquadFresh(id).catch(() => null);

    if (writeError) {
      return { data: refetched ?? undefined, error: writeError };
    }

    return { data: refetched ?? undefined };
  }

  /**
   * Persists the parts of a squad update that live outside the squads row.
   * Locks go through the member-safe RPC, polls and date proposals use their
   * own tables (so two members voting at once cannot overwrite each other).
   */
  private async persistSquadDiff(
    squadId: string,
    prev: Squad,
    next: Partial<Squad>,
  ): Promise<void> {
    if (
      "lockedDestination" in next &&
      next.lockedDestination !== prev.lockedDestination
    ) {
      await this.setDecision(squadId, "destination", next.lockedDestination ?? null);
    }

    if ("lockedBudget" in next && next.lockedBudget !== prev.lockedBudget) {
      await this.setDecision(squadId, "budget", next.lockedBudget ?? null);
    }

    if ("lockedDates" in next) {
      const a = prev.lockedDates;
      const b = next.lockedDates;
      if (a?.start !== b?.start || a?.end !== b?.end) {
        await this.setDecision(squadId, "dates", b ?? null);
      }
    }

    if (next.polls !== undefined && next.polls !== prev.polls) {
      await this.persistPollDiff(squadId, prev.polls, next.polls);
    }

    if (
      next.dateProposals !== undefined &&
      next.dateProposals !== prev.dateProposals
    ) {
      await this.persistDateDiff(squadId, prev.dateProposals, next.dateProposals);
    }

    await this.syncRelationalCollections(squadId, prev, next);
  }

  private async persistPollDiff(
    squadId: string,
    prevPolls: Poll[],
    nextPolls: Poll[],
  ): Promise<void> {
    const prevById = new Map(prevPolls.map((p) => [p.id, p]));
    const nextById = new Map(nextPolls.map((p) => [p.id, p]));

    for (const poll of prevPolls) {
      if (!nextById.has(poll.id)) {
        await this.deletePoll(squadId, poll.id);
      }
    }

    const created = new Set<string>();

    for (const poll of nextPolls) {
      const prevPoll = prevById.get(poll.id);
      if (!prevPoll) {
        await this.createPoll(squadId, poll);
        created.add(poll.id);
        continue;
      }

      if (poll.question !== prevPoll.question) {
        // Questions are intentionally immutable; option edits are not exposed.
        continue;
      }
    }

    for (const poll of nextPolls) {
      if (created.has(poll.id)) continue;
      const prevPoll = prevById.get(poll.id);
      if (!prevPoll) continue;

      // One vote per member per poll. Check additions first so a moved vote
      // is written as one atomic set, not an unvote followed by a vote.
      let addedOption: string | null = null;
      for (const option of poll.options) {
        const previousVotes = prevPoll.options.find((o) => o.id === option.id)?.votes ?? [];
        if (option.votes.some((v) => !previousVotes.includes(v))) {
          addedOption = option.id;
          break;
        }
      }

      if (addedOption) {
        await this.setPollVote(poll.id, addedOption);
        continue;
      }

      const removed = poll.options.some((option) => {
        const previousVotes = prevPoll.options.find((o) => o.id === option.id)?.votes ?? [];
        return previousVotes.some((v) => !option.votes.includes(v));
      });

      if (removed) {
        await this.setPollVote(poll.id, null);
      }
    }
  }

  private async persistDateDiff(
    squadId: string,
    prevProposals: DateProposal[],
    nextProposals: DateProposal[],
  ): Promise<void> {
    const prevById = new Map(prevProposals.map((p) => [p.id, p]));
    const nextById = new Map(nextProposals.map((p) => [p.id, p]));

    for (const proposal of prevProposals) {
      if (!nextById.has(proposal.id)) {
        await this.deleteDateProposal(squadId, proposal.id);
      }
    }

    const created = new Set<string>();

    for (const proposal of nextProposals) {
      if (!prevById.has(proposal.id)) {
        await this.createDateProposal(squadId, proposal);
        created.add(proposal.id);
      }
    }

    for (const proposal of nextProposals) {
      if (created.has(proposal.id)) continue;
      const prevProposal = prevById.get(proposal.id);
      if (!prevProposal) continue;

      const added = proposal.votes.some((v) => !prevProposal.votes.includes(v));
      const removed = prevProposal.votes.some((v) => !proposal.votes.includes(v));

      if (added) {
        await this.setDateVote(proposal.id, true);
      } else if (removed) {
        await this.setDateVote(proposal.id, false);
      }
    }
  }

  /**
   * Syncs members, destinations, destination votes and budget preferences.
   * Errors propagate so the caller can roll the optimistic update back; the
   * individual methods already no-op for dev-mode (non-uuid) ids.
   */
  private async syncRelationalCollections(
    squadId: string,
    prev: Squad,
    next: Partial<Squad>,
  ): Promise<void> {
    const nextMembers = next.members ?? prev.members;
    const prevMemberIds = new Set(prev.members.map((m) => m.id));
    const nextMemberIds = new Set(nextMembers.map((m) => m.id));

    for (const member of nextMembers) {
      if (!prevMemberIds.has(member.id)) {
        await this.addMember(squadId, member);
      }
    }
    for (const member of prev.members) {
      if (!nextMemberIds.has(member.id)) {
        await this.removeMember(squadId, member.id);
      }
    }

    const nextDests = next.destinations ?? prev.destinations;
    const prevDestSet = new Set(prev.destinations);
    const nextDestSet = new Set(nextDests);
    const createdBy = next.createdBy ?? prev.createdBy;

    for (const name of nextDests) {
      if (!prevDestSet.has(name)) {
        await this.addDestination(squadId, name, createdBy);
      }
    }
    for (const name of prev.destinations) {
      if (!nextDestSet.has(name)) {
        await this.removeDestination(squadId, name);
      }
    }

    const prevVotes = new Map(prev.votes.map((v) => [v.memberId, v.destination]));
    const nextVotes = new Map((next.votes ?? prev.votes).map((v) => [v.memberId, v.destination]));

    for (const [memberId, destination] of nextVotes) {
      if (prevVotes.get(memberId) !== destination) {
        await this.upsertDestinationVote(squadId, { memberId, destination });
      }
    }
    for (const memberId of prevVotes.keys()) {
      if (!nextVotes.has(memberId)) {
        await this.deleteDestinationVote(squadId, memberId);
      }
    }

    const prevBudget = new Map(prev.budgetPreferences.map((p) => [p.memberId, p.amount]));
    const nextBudget = new Map((next.budgetPreferences ?? prev.budgetPreferences).map((p) => [p.memberId, p.amount]));

    for (const [memberId, amount] of nextBudget) {
      if (prevBudget.get(memberId) !== amount) {
        await this.upsertBudgetPreference(squadId, { memberId, amount });
      }
    }
    for (const memberId of prevBudget.keys()) {
      if (!nextBudget.has(memberId)) {
        await this.deleteBudgetPreference(squadId, memberId);
      }
    }
  }

  async createPoll(squadId: string, poll: Poll): Promise<void> {
    if (!isUuid(squadId) || !isUuid(poll.id)) {
      return;
    }

    const { error } = await this.supabase.from("polls").insert({
      id: poll.id,
      squad_id: squadId,
      question: poll.question,
      created_by: poll.createdBy,
    });
    if (error) throw new Error(error.message);

    const options = poll.options
      .filter((option) => isUuid(option.id))
      .map((option) => ({
        id: option.id,
        poll_id: poll.id,
        label: option.label,
      }));

    if (options.length > 0) {
      const { error: optionsError } = await this.supabase
        .from("poll_options")
        .insert(options);
      if (optionsError) {
        await this.supabase.from("polls").delete().eq("id", poll.id);
        throw new Error(optionsError.message);
      }
    }
  }

  async deletePoll(squadId: string, pollId: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(pollId)) return;
    const { error } = await this.supabase
      .from("polls")
      .delete()
      .eq("id", pollId)
      .eq("squad_id", squadId);
    if (error) throw new Error(error.message);
  }

  async setPollVote(pollId: string, optionId: string | null): Promise<void> {
    if (!isUuid(pollId)) return;
    if (optionId !== null && !isUuid(optionId)) return;
    const { error } = await this.supabase.rpc("set_poll_vote", {
      p_poll_id: pollId,
      p_option_id: optionId,
    });
    if (error) throw new Error(error.message);
  }

  async createDateProposal(squadId: string, proposal: DateProposal): Promise<void> {
    if (!isUuid(squadId) || !isUuid(proposal.id) || !isUuid(proposal.proposedBy)) {
      return;
    }

    const { error } = await this.supabase.from("date_proposals").insert({
      id: proposal.id,
      squad_id: squadId,
      start_date: proposal.startDate,
      end_date: proposal.endDate,
      proposed_by: proposal.proposedBy,
    });
    if (error) throw new Error(error.message);

    const { error: voteError } = await this.supabase
      .from("date_proposal_votes")
      .insert({
        date_proposal_id: proposal.id,
        member_id: proposal.proposedBy,
      });
    if (voteError) {
      // The proposer's initial vote is part of the action; do not leave a
      // proposal behind that nobody voted for.
      await this.supabase.from("date_proposals").delete().eq("id", proposal.id);
      throw new Error(voteError.message);
    }
  }

  async deleteDateProposal(squadId: string, proposalId: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(proposalId)) return;
    const { error } = await this.supabase
      .from("date_proposals")
      .delete()
      .eq("id", proposalId)
      .eq("squad_id", squadId);
    if (error) throw new Error(error.message);
  }

  async setDateVote(proposalId: string, vote: boolean): Promise<void> {
    if (!isUuid(proposalId)) return;
    const { error } = await this.supabase.rpc("set_date_vote", {
      p_proposal_id: proposalId,
      p_vote: vote,
    });
    if (error) throw new Error(error.message);
  }

  async fetchSquadEvents(squadId: string, limit = 30): Promise<SquadEvent[]> {
    if (!isUuid(squadId)) return [];
    const { data, error } = await this.supabase
      .from("squad_events")
      .select("id, squad_id, actor_id, kind, meta, created_at")
      .eq("squad_id", squadId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);

    return (data ?? []).map((row) => ({
      id: row.id as string,
      squadId: row.squad_id as string,
      actorId: (row.actor_id as string | null) ?? null,
      kind: row.kind as string,
      meta: (row.meta as Record<string, unknown>) ?? {},
      createdAt: row.created_at as string,
    }));
  }

  async deleteSquad(id: string): Promise<void> {
    if (isUuid(id)) {
      const { error } = await this.supabase.from("squads").delete().eq("id", id);
      if (error) throw new Error(error.message);
    }
    saveCachedSquads(loadCachedSquads().filter((s) => s.id !== id));
  }

  async addMember(squadId: string, member: SquadMember): Promise<void> {
    if (!isUuid(squadId) || !isUuid(member.id)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = { ...squad, members: [...squad.members.filter((m) => m.id !== member.id), member] };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase.from("squad_members").insert({
      squad_id: squadId,
      profile_id: member.id,
      verified: false,
    });
    if (error) throw new Error(error.message);
  }

  async removeMember(squadId: string, memberId: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = { ...squad, members: squad.members.filter((m) => m.id !== memberId) };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase
      .from("squad_members")
      .delete()
      .eq("squad_id", squadId)
      .eq("profile_id", memberId);
    if (error) throw new Error(error.message);
  }

  async updateMember(squadId: string, memberId: string, updates: Partial<SquadMember>): Promise<void> {
    if (!isUuid(squadId) || !isUuid(memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = {
          ...squad,
          members: squad.members.map((m) => (m.id === memberId ? { ...m, ...updates } : m)),
        };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const dbChanges: Record<string, unknown> = {};
    if (updates.upiId !== undefined) dbChanges.upi_id = updates.upiId;
    if (Object.keys(dbChanges).length === 0) return;

    const { error } = await this.supabase
      .from("squad_members")
      .update(dbChanges)
      .eq("squad_id", squadId)
      .eq("profile_id", memberId);
    if (error) throw new Error(error.message);
  }

  async joinSquad(inviteCode: string): Promise<{ squadId?: string; squad?: Squad; error?: string }> {
    const { data, error } = await this.supabase.rpc("join_squad", {
      p_invite_code: inviteCode,
    });
    if (error) return { error: error.message };

    const squadId = (data as { id?: string } | undefined)?.id;
    if (!squadId) return { error: "Squad not found" };

    const squad = await this.fetchSquad(squadId).catch(() => null);
    return squad ? { squadId, squad } : { squadId };
  }

  async addDestination(squadId: string, name: string, createdBy: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(createdBy)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad && !squad.destinations.includes(name)) {
        const updated = { ...squad, destinations: [...squad.destinations, name] };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase.from("destinations").insert({
      squad_id: squadId,
      name,
      created_by: createdBy,
    });
    if (error) throw new Error(error.message);
  }

  async removeDestination(squadId: string, name: string): Promise<void> {
    if (!isUuid(squadId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = { ...squad, destinations: squad.destinations.filter((d) => d !== name) };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase
      .from("destinations")
      .delete()
      .eq("squad_id", squadId)
      .eq("name", name);
    if (error) throw new Error(error.message);
  }

  async upsertDestinationVote(squadId: string, vote: DestinationVote): Promise<void> {
    if (!isUuid(squadId) || !isUuid(vote.memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = {
          ...squad,
          votes: [...squad.votes.filter((v) => v.memberId !== vote.memberId), vote],
        };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase.from("destination_votes").upsert(
      {
        squad_id: squadId,
        member_id: vote.memberId,
        destination: vote.destination,
      },
      { onConflict: "squad_id,member_id" },
    );
    if (error) throw new Error(error.message);
  }

  async deleteDestinationVote(squadId: string, memberId: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = { ...squad, votes: squad.votes.filter((v) => v.memberId !== memberId) };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase
      .from("destination_votes")
      .delete()
      .eq("squad_id", squadId)
      .eq("member_id", memberId);
    if (error) throw new Error(error.message);
  }

  async upsertBudgetPreference(squadId: string, pref: BudgetPreference): Promise<void> {
    if (!isUuid(squadId) || !isUuid(pref.memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = {
          ...squad,
          budgetPreferences: [...squad.budgetPreferences.filter((p) => p.memberId !== pref.memberId), pref],
        };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase.from("budget_preferences").upsert(
      {
        squad_id: squadId,
        member_id: pref.memberId,
        amount: pref.amount,
      },
      { onConflict: "squad_id,member_id" },
    );
    if (error) throw new Error(error.message);
  }

  async deleteBudgetPreference(squadId: string, memberId: string): Promise<void> {
    if (!isUuid(squadId) || !isUuid(memberId)) {
      const all = loadCachedSquads();
      const squad = all.find((s) => s.id === squadId);
      if (squad) {
        const updated = { ...squad, budgetPreferences: squad.budgetPreferences.filter((p) => p.memberId !== memberId) };
        saveCachedSquads(all.map((s) => (s.id === squadId ? updated : s)));
      }
      return;
    }

    const { error } = await this.supabase
      .from("budget_preferences")
      .delete()
      .eq("squad_id", squadId)
      .eq("member_id", memberId);
    if (error) throw new Error(error.message);
  }

  subscribeToSquad(id: string, onUpdate: (squad: Squad) => void): { unsubscribe: () => void } {
    if (!isUuid(id)) {
      return { unsubscribe: () => {} };
    }

    let refetching = false;
    const refetch = async () => {
      if (refetching) return;
      refetching = true;
      try {
        const squad = await this.fetchSquadFresh(id);
        if (squad) onUpdate(squad);
      } finally {
        refetching = false;
      }
    };

    const channel = this.supabase
      .channel(`squad:${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "squads", filter: `id=eq.${id}` },
        refetch,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "squad_events",
          filter: `squad_id=eq.${id}`,
        },
        refetch,
      )
      .subscribe();

    return {
      unsubscribe: () => {
        this.supabase.removeChannel(channel);
      },
    };
  }

  queueMutation(mutation: Omit<PendingMutation, "createdAt" | "retryCount">): void {
    const queue = loadQueue();
    queue.push({ ...mutation, createdAt: new Date().toISOString(), retryCount: 0 });
    if (queue.length > MAX_QUEUE) queue.shift();
    saveQueue(queue);
  }

  async flushQueue(): Promise<{ ok: number; failed: PendingMutation[] }> {
    const queue = loadQueue();
    if (queue.length === 0) return { ok: 0, failed: [] };

    const failed: PendingMutation[] = [];
    let ok = 0;

    for (const mutation of queue) {
      try {
        if (mutation.type === "updateSquad") {
          const payload = mutation.payload as { id: string; changes: Partial<Squad>; previous?: Squad };
          const result = await this.updateSquad(payload.id, payload.changes, undefined, payload.previous);
          if (result.error) throw new Error(result.error);
          if (result.conflict) throw new Error("conflict");
        }
        ok++;
      } catch {
        failed.push({ ...mutation, retryCount: mutation.retryCount + 1 });
      }
    }

    saveQueue(failed.filter((m) => m.retryCount < 3));
    return { ok, failed: failed.filter((m) => m.retryCount >= 3) };
  }

  getPendingCount(): number {
    return loadQueue().length;
  }
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

export function mapRowToSquad(row: Record<string, unknown>): Squad {
  const members: SquadMember[] = ((row.squad_members as Record<string, unknown>[]) ?? []).map((m: Record<string, unknown>) => {
    const profile = (m.profiles as Record<string, unknown> | undefined) ?? {};
    const displayName = (profile.display_name as string | undefined) || (m.display_name as string | undefined) || "";
    return {
      id: m.profile_id as string,
      name: displayName || "Member",
      initial: (displayName || "M").charAt(0).toUpperCase(),
      color: (profile.avatar_color as string | undefined) || "bg-accent",
      verified: (m.verified as boolean) ?? false,
      joinedAt: m.joined_at as string || new Date().toISOString(),
      upiId: (m.upi_id as string | undefined) || undefined,
    };
  });

  const storedDateProposals = parseJson<DateProposal[] | null>(row.date_proposals_json, null);
  const storedPolls = parseJson<Poll[] | null>(row.polls_json, null);

  const relationalDateProposals: DateProposal[] = (
    (row.date_proposals as Record<string, unknown>[]) ?? []
  ).map((p) => ({
    id: p.id as string,
    startDate: p.start_date as string,
    endDate: p.end_date as string,
    proposedBy: p.proposed_by as string,
    votes: ((p.date_proposal_votes as Record<string, unknown>[]) ?? []).map(
      (v) => v.member_id as string,
    ),
    createdAt: p.created_at as string,
  }));

  const relationalPolls: Poll[] = (
    (row.polls as Record<string, unknown>[]) ?? []
  ).map((p) => ({
    id: p.id as string,
    question: p.question as string,
    options: ((p.poll_options as Record<string, unknown>[]) ?? []).map((o) => ({
      id: o.id as string,
      label: o.label as string,
      votes: ((o.poll_votes as Record<string, unknown>[]) ?? []).map(
        (v) => v.member_id as string,
      ),
    })),
    createdBy: p.created_by as string,
    createdAt: p.created_at as string,
  }));

  const lockedDates = row.locked_dates
    ? typeof row.locked_dates === "string"
      ? (parseJson<{ start: string; end: string } | null>(row.locked_dates, null) ?? undefined)
      : (row.locked_dates as { start: string; end: string })
    : undefined;

  return {
    id: row.id as string,
    name: row.name as string,
    inviteCode: row.invite_code as string,
    createdBy: row.created_by as string,
    destination: (row.destination as string) ?? undefined,
    lockedDestination: (row.locked_destination as string) ?? undefined,
    destinations: ((row.destinations as Record<string, unknown>[]) ?? []).map((d) => d.name as string),
    members,
    memberLimit: (row.member_limit as number) ?? 8,
    votes: ((row.destination_votes as Record<string, unknown>[]) ?? []).map((v) => ({
      memberId: v.member_id as string,
      destination: v.destination as string,
    })),
    budgetPerPerson: Number(row.budget_per_person ?? 0) || 0,
    lockedBudget:
      row.locked_budget === null || row.locked_budget === undefined
        ? undefined
        : Number(row.locked_budget),
    budgetPreferences: ((row.budget_preferences as Record<string, unknown>[]) ?? []).map((p) => ({
      memberId: p.member_id as string,
      amount: Number(p.amount) || 0,
    })),
    // Normalized rows are authoritative after migration 009. The JSONB
    // fallback only covers squads that predate the backfill in dev mode.
    dateProposals:
      relationalDateProposals.length > 0
        ? relationalDateProposals
        : (storedDateProposals ?? []),
    lockedDates,
    polls: relationalPolls.length > 0 ? relationalPolls : (storedPolls ?? []),
    status: (row.status as Squad["status"]) ?? "planning",
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string) ?? undefined,
  };
}
