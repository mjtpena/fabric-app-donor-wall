import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  type Benefit,
  type BenefitKind,
  type Gala,
  type Schema,
  type Sponsor,
  type SponsorStatus,
  type Tier,
} from '../model';
import {
  checkTierFit,
  computeFinancials,
  computeSeatAllocation,
  computeSponsorAgeing,
  findExclusivityConflictForCandidate,
  isBenefitDueSoon,
  isBenefitOverdue,
  listExclusivityConflicts,
  type AgeingInfo,
  type ExclusivityConflict,
  type GalaFinancials,
  type SeatAllocationSummary,
} from './rules';

export class RuleError extends Error {
  readonly category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface Actor {
  sub: string;
  name: string;
  isAdmin?: boolean;
  role?: string;
}

export interface GalaSnapshot {
  gala: Gala;
  tiers: Tier[];
  sponsors: Sponsor[];
  benefits: Benefit[];
  conflicts: ExclusivityConflict[];
  seats: SeatAllocationSummary;
  financials: GalaFinancials;
  ageing: AgeingInfo[];
  overdueBenefits: Benefit[];
  dueSoonBenefits: Benefit[];
}

export function actorFromPerson(me: Person, role?: string): Actor {
  return { sub: me.sub, name: me.displayName, isAdmin: me.isAdmin === true, role };
}

export function isTreasurer(actor: Actor): boolean {
  const r = (actor.role ?? '').toLowerCase();
  return actor.isAdmin === true || r.includes('treasurer') || actor.sub === 'demo-treasurer';
}

export function canManageSponsor(actor: Actor, sponsor?: Sponsor): boolean {
  const r = (actor.role ?? '').toLowerCase();
  if (r === 'viewer' || actor.sub === 'demo-viewer') return false;
  if (actor.isAdmin) return true;
  if (!sponsor) return r.includes('owner') || r.includes('lead') || actor.sub === 'demo-owner';
  return sponsor.ownerSub === actor.sub;
}

export async function loadGalaSnapshot(store: DataStore<Schema>, now = new Date()): Promise<GalaSnapshot | null> {
  const [galas, tiers, sponsors, benefits] = await Promise.all([
    store.repo('Gala').list({ limit: 50 }),
    store.repo('Tier').list({ limit: 100 }),
    store.repo('Sponsor').list({ limit: 500 }),
    store.repo('Benefit').list({ limit: 1000 }),
  ]);
  const gala = galas[0];
  if (!gala) return null;

  const galaTiers = tiers
    .filter((t) => t.galaId === gala.id)
    .sort((a, b) => b.minAmount - a.minAmount);
  const galaSponsors = sponsors
    .filter((s) => s.galaId === gala.id)
    .sort((a, b) => b.pledged - a.pledged || a.org.localeCompare(b.org));
  const galaBenefits = benefits
    .filter((b) => b.galaId === gala.id)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  const conflicts = listExclusivityConflicts(galaSponsors, galaTiers);
  const seats = computeSeatAllocation(gala, galaSponsors, galaTiers);
  const financials = computeFinancials(gala, galaSponsors, galaTiers);
  const ageing = galaSponsors.map((s) => computeSponsorAgeing(s, now));
  const overdueBenefits = galaBenefits.filter((b) => isBenefitOverdue(b, now));
  const dueSoonBenefits = galaBenefits.filter((b) => isBenefitDueSoon(b, now));

  return {
    gala,
    tiers: galaTiers,
    sponsors: galaSponsors,
    benefits: galaBenefits,
    conflicts,
    seats,
    financials,
    ageing,
    overdueBenefits,
    dueSoonBenefits,
  };
}

export async function createSponsor(
  store: DataStore<Schema>,
  input: {
    galaId: string;
    org: string;
    category: string;
    tierId: string;
    pledged: number;
    status: SponsorStatus;
    tableNo?: number | null;
  },
  actor: Actor,
  now = new Date(),
): Promise<Sponsor> {
  if (!canManageSponsor(actor)) {
    throw new PermissionError('You do not have permission to add a sponsor.');
  }
  const org = input.org.trim();
  if (org.length < limits.org.min || org.length > limits.org.max) {
    throw new RuleError(`Organisation name must be ${limits.org.min}–${limits.org.max} characters.`);
  }
  const category = input.category.trim();
  if (!category || category.length > limits.category.max) {
    throw new RuleError(`Category must be 1–${limits.category.max} characters.`);
  }

  const snap = await loadGalaSnapshot(store, now);
  if (!snap || snap.gala.id !== input.galaId) throw new RuleError('Gala not found.');
  const tier = snap.tiers.find((t) => t.id === input.tierId);
  if (!tier) throw new RuleError('Selected tier not found.');

  // Rule 1: Tier fit
  const fit = checkTierFit(input.pledged, tier, snap.tiers);
  if (!fit.ok) {
    throw new RuleError(
      `Pledge is $${fit.shortfall.toLocaleString()} below the ${tier.tierName} minimum ($${tier.minAmount.toLocaleString()}).`,
    );
  }

  // Rule 2: Exclusivity
  const conflict = findExclusivityConflictForCandidate(
    { tierId: tier.id, category, status: input.status },
    tier,
    snap.sponsors,
  );
  if (conflict) {
    throw new RuleError(
      `${tier.tierName} category "${category}" is already held exclusively by ${conflict.org}.`,
    );
  }

  // Rule 3: Room seats & table capacity
  if (input.status !== 'lapsed') {
    if (snap.seats.totalUsed + tier.seats > snap.seats.roomCapacity) {
      throw new RuleError(
        `Adding ${tier.seats} seats exceeds room capacity (${snap.seats.roomCapacity} seats).`,
      );
    }
    if (input.tableNo != null) {
      if (input.tableNo < 1 || input.tableNo > snap.gala.tables) {
        throw new RuleError(`Table number must be between 1 and ${snap.gala.tables}.`);
      }
      const existingAtTable = snap.seats.tableCounts.get(input.tableNo) ?? 0;
      if (existingAtTable + tier.seats > snap.gala.seatsPerTable) {
        throw new RuleError(
          `Table ${input.tableNo} has ${existingAtTable}/${snap.gala.seatsPerTable} seats used; cannot add ${tier.seats}.`,
        );
      }
    }
  }

  const invoicedAt = input.status === 'invoiced' || input.status === 'paid' ? now.toISOString() : null;
  const dueAt =
    input.status === 'invoiced'
      ? new Date(now.getTime() + 30 * 86_400_000).toISOString()
      : null;
  const paidAt = input.status === 'paid' ? now.toISOString() : null;

  const created = await store.repo('Sponsor').create({
    galaId: input.galaId,
    org,
    category,
    tierId: tier.id,
    pledged: input.pledged,
    status: input.status,
    invoicedAt,
    dueAt,
    paidAt,
    tableNo: input.tableNo ?? null,
    ownerSub: actor.sub,
    ownerName: actor.name,
  });

  // Auto-provision core entitlement benefits
  const defaultKinds: BenefitKind[] = ['seats', 'table-sign'];
  if (tier.logoSlot !== 'none') defaultKinds.push('programme-logo');
  if (tier.speakingSlot) defaultKinds.push('speech');
  const dueDate = new Date(now.getTime() + 14 * 86_400_000).toISOString();
  for (const kind of defaultKinds) {
    await store.repo('Benefit').create({
      sponsorId: created.id,
      galaId: input.galaId,
      ownerSub: actor.sub,
      kind,
      dueAt: dueDate,
      doneAt: null,
      evidence: null,
    });
  }

  return created;
}

export async function assignSponsorTable(
  store: DataStore<Schema>,
  sponsorId: string,
  tableNo: number | null,
  actor: Actor,
): Promise<Sponsor> {
  const snap = await loadGalaSnapshot(store);
  if (!snap) throw new RuleError('Gala not found.');
  const sponsor = snap.sponsors.find((s) => s.id === sponsorId);
  if (!sponsor) throw new RuleError('Sponsor not found.');
  if (!canManageSponsor(actor, sponsor)) {
    throw new PermissionError('Only the sponsorship lead or relationship owner can assign tables.');
  }
  if (tableNo !== null) {
    if (tableNo < 1 || tableNo > snap.gala.tables) {
      throw new RuleError(`Table must be between 1 and ${snap.gala.tables}.`);
    }
    const tier = snap.tiers.find((t) => t.id === sponsor.tierId);
    const seatsNeeded = tier?.seats ?? 0;
    const otherSponsors = snap.sponsors.filter((s) => s.id !== sponsor.id);
    const allocWithout = computeSeatAllocation(snap.gala, otherSponsors, snap.tiers);
    const usedAtTable = allocWithout.tableCounts.get(tableNo) ?? 0;
    if (usedAtTable + seatsNeeded > snap.gala.seatsPerTable) {
      throw new RuleError(
        `Table ${tableNo} would exceed ${snap.gala.seatsPerTable} seats (${usedAtTable} + ${seatsNeeded}).`,
      );
    }
  }
  return store.repo('Sponsor').update(sponsorId, { tableNo });
}

export async function markSponsorPaid(
  store: DataStore<Schema>,
  sponsorId: string,
  actor: Actor,
  now = new Date(),
): Promise<Sponsor> {
  if (!isTreasurer(actor)) {
    throw new PermissionError('Only the Treasurer or Sponsorship Lead can mark invoices paid.');
  }
  const sponsor = await store.repo('Sponsor').get(sponsorId);
  if (!sponsor) throw new RuleError('Sponsor not found.');
  return store.repo('Sponsor').update(sponsorId, {
    status: 'paid',
    paidAt: now.toISOString(),
  });
}

export async function lapseSponsor(
  store: DataStore<Schema>,
  sponsorId: string,
  actor: Actor,
): Promise<Sponsor> {
  const sponsor = await store.repo('Sponsor').get(sponsorId);
  if (!sponsor) throw new RuleError('Sponsor not found.');
  if (!canManageSponsor(actor, sponsor) && !isTreasurer(actor)) {
    throw new PermissionError('Only the Sponsorship Lead, Treasurer, or owner can lapse a sponsor.');
  }
  return store.repo('Sponsor').update(sponsorId, {
    status: 'lapsed',
    tableNo: null,
  });
}

export async function completeBenefit(
  store: DataStore<Schema>,
  benefitId: string,
  evidence: string,
  actor: Actor,
  now = new Date(),
): Promise<Benefit> {
  const benefit = await store.repo('Benefit').get(benefitId);
  if (!benefit) throw new RuleError('Benefit not found.');
  const r = (actor.role ?? '').toLowerCase();
  if (r === 'viewer' || actor.sub === 'demo-viewer') {
    throw new PermissionError('Viewers cannot tick deliverables.');
  }
  if (!actor.isAdmin && benefit.ownerSub !== actor.sub) {
    throw new PermissionError('You can only polish deliverables for your own sponsors.');
  }
  const trimmed = evidence.trim();
  if (!trimmed || trimmed.length > limits.evidence.max) {
    throw new RuleError(`Evidence note is required (1–${limits.evidence.max} characters).`);
  }
  return store.repo('Benefit').update(benefitId, {
    doneAt: now.toISOString(),
    evidence: trimmed,
  });
}
