import type { Benefit, Gala, Sponsor, Tier } from '../model';
import {
  BENEFIT_DUE_SOON_DAYS,
  DEFAULT_TICKETED_SEATS,
  LAPSE_OVERDUE_DAYS,
  UPGRADE_NUDGE_RATIO,
  type AgeingBucket,
} from './config';

export interface TierFitResult {
  ok: boolean;
  shortfall: number;
  upgradeNudge: {
    nextTierId: string;
    nextTierName: string;
    gap: number;
  } | null;
}

export interface ExclusivityConflict {
  tierId: string;
  tierName: string;
  category: string;
  sponsorIds: string[];
  orgs: string[];
}

export interface SeatAllocationSummary {
  roomCapacity: number;
  sponsorSeats: number;
  ticketedSeats: number;
  totalUsed: number;
  remainingSeats: number;
  tableCounts: Map<number, number>;
  overbookedTables: number[];
}

export interface ReceiptBreakdown {
  sponsorId: string;
  org: string;
  tierName: string;
  pledged: number;
  seats: number;
  ticketPrice: number;
  fairValue: number;
  deductibleGift: number;
}

export interface AgeingInfo {
  sponsor: Sponsor;
  daysOverdue: number;
  bucket: AgeingBucket;
  canLapse: boolean;
  /** 0..1 patina intensity for the brass donor wall. */
  patina: number;
}

export interface GalaFinancials {
  target: number;
  totalCommitted: number;
  totalPaid: number;
  paidSeats: number;
  cateringDeduction: number;
  netRaised: number;
  targetCoverageRatio: number;
  dollarsToTarget: number;
}

/** Rule 1: pledged >= tier.minAmount else blocked; within 10% below next tier shows upgrade nudge. */
export function checkTierFit(pledged: number, tier: Tier, allTiers: Tier[]): TierFitResult {
  const shortfall = Math.max(0, tier.minAmount - pledged);
  const ok = shortfall === 0;

  const sortedAsc = [...allTiers].sort((a, b) => a.minAmount - b.minAmount);
  const nextTier = sortedAsc.find((t) => t.minAmount > tier.minAmount);
  let upgradeNudge: TierFitResult['upgradeNudge'] = null;

  if (ok && nextTier) {
    const gap = nextTier.minAmount - pledged;
    const threshold = nextTier.minAmount * UPGRADE_NUDGE_RATIO;
    if (gap > 0 && gap <= threshold) {
      upgradeNudge = {
        nextTierId: nextTier.id,
        nextTierName: nextTier.tierName,
        gap,
      };
    }
  }

  return { ok, shortfall, upgradeNudge };
}

/** Rule 2: Where tier.exclusiveCategory is true, two non-lapsed sponsors in same category & tier conflict. */
export function findExclusivityConflictForCandidate(
  candidate: { id?: string; tierId: string; category: string; status: Sponsor['status'] },
  tier: Tier,
  existingSponsors: Sponsor[],
): Sponsor | null {
  if (!tier.exclusiveCategory || candidate.status === 'lapsed') return null;
  const cat = candidate.category.trim().toLowerCase();
  if (!cat) return null;
  return (
    existingSponsors.find(
      (s) =>
        s.id !== candidate.id &&
        s.tierId === tier.id &&
        s.status !== 'lapsed' &&
        s.category.trim().toLowerCase() === cat,
    ) ?? null
  );
}

/** Detect all active exclusivity conflicts across the gala (for Today panel & wall indicators). */
export function listExclusivityConflicts(sponsors: Sponsor[], tiers: Tier[]): ExclusivityConflict[] {
  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  const groups = new Map<string, Sponsor[]>();

  for (const s of sponsors) {
    if (s.status === 'lapsed') continue;
    const tier = tierMap.get(s.tierId);
    if (!tier?.exclusiveCategory) continue;
    const key = `${tier.id}::${s.category.trim().toLowerCase()}`;
    const list = groups.get(key) ?? [];
    list.push(s);
    groups.set(key, list);
  }

  const conflicts: ExclusivityConflict[] = [];
  for (const [, list] of groups) {
    if (list.length > 1) {
      const tier = tierMap.get(list[0].tierId)!;
      conflicts.push({
        tierId: tier.id,
        tierName: tier.tierName,
        category: list[0].category,
        sponsorIds: list.map((s) => s.id),
        orgs: list.map((s) => s.org),
      });
    }
  }
  return conflicts;
}

/** Rule 3: Room seat capacity and per-table capacity checks (lapsed sponsors free their seats). */
export function computeSeatAllocation(
  gala: Gala,
  sponsors: Sponsor[],
  tiers: Tier[],
  ticketedSeats = DEFAULT_TICKETED_SEATS,
): SeatAllocationSummary {
  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  const roomCapacity = gala.tables * gala.seatsPerTable;
  const tableCounts = new Map<number, number>();
  let sponsorSeats = 0;

  for (const s of sponsors) {
    if (s.status === 'lapsed') continue;
    const seats = tierMap.get(s.tierId)?.seats ?? 0;
    sponsorSeats += seats;
    if (s.tableNo != null && s.tableNo >= 1) {
      tableCounts.set(s.tableNo, (tableCounts.get(s.tableNo) ?? 0) + seats);
    }
  }

  const overbookedTables: number[] = [];
  for (const [tableNo, count] of tableCounts) {
    if (count > gala.seatsPerTable) overbookedTables.push(tableNo);
  }

  const totalUsed = sponsorSeats + ticketedSeats;
  return {
    roomCapacity,
    sponsorSeats,
    ticketedSeats,
    totalUsed,
    remainingSeats: roomCapacity - totalUsed,
    tableCounts,
    overbookedTables,
  };
}

/** Rule 4: Receipt breakdown — deductible gift = max(0, pledged - seats * ticketPrice). */
export function computeReceipt(sponsor: Sponsor, tier: Tier, gala: Gala): ReceiptBreakdown {
  const fairValue = tier.seats * gala.ticketPrice;
  const deductibleGift = Math.max(0, sponsor.pledged - fairValue);
  return {
    sponsorId: sponsor.id,
    org: sponsor.org,
    tierName: tier.tierName,
    pledged: sponsor.pledged,
    seats: tier.seats,
    ticketPrice: gala.ticketPrice,
    fairValue,
    deductibleGift,
  };
}

/** Rule 4b: Gala net raised = Σ paid pledged − paidSeats × costPerHead. */
export function computeFinancials(gala: Gala, sponsors: Sponsor[], tiers: Tier[]): GalaFinancials {
  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  let totalCommitted = 0;
  let totalPaid = 0;
  let paidSeats = 0;

  for (const s of sponsors) {
    if (s.status === 'lapsed' || s.status === 'prospect') continue;
    totalCommitted += s.pledged;
    if (s.status === 'paid') {
      totalPaid += s.pledged;
      paidSeats += tierMap.get(s.tierId)?.seats ?? 0;
    }
  }

  const cateringDeduction = paidSeats * gala.costPerHead;
  const netRaised = Math.max(0, totalPaid - cateringDeduction);
  const targetCoverageRatio = gala.target > 0 ? totalCommitted / gala.target : 0;
  const dollarsToTarget = Math.max(0, gala.target - totalCommitted);

  return {
    target: gala.target,
    totalCommitted,
    totalPaid,
    paidSeats,
    cateringDeduction,
    netRaised,
    targetCoverageRatio,
    dollarsToTarget,
  };
}

/** Rule 5: Invoice ageing buckets (0-30, 31-60, 61-90, 90+) and patina intensity. */
export function computeSponsorAgeing(sponsor: Sponsor, now: Date): AgeingInfo {
  if (sponsor.status !== 'invoiced' || !sponsor.dueAt) {
    return { sponsor, daysOverdue: 0, bucket: 'current', canLapse: false, patina: 0 };
  }
  const diffMs = now.getTime() - new Date(sponsor.dueAt).getTime();
  const daysOverdue = Math.max(0, Math.floor(diffMs / 86_400_000));

  let bucket: AgeingBucket = 'current';
  if (daysOverdue > 90) bucket = '90+';
  else if (daysOverdue >= 61) bucket = '61-90';
  else if (daysOverdue >= 31) bucket = '31-60';
  else if (daysOverdue >= 1) bucket = '0-30';

  const patina = Math.min(1, daysOverdue / 75);
  return {
    sponsor,
    daysOverdue,
    bucket,
    canLapse: daysOverdue >= LAPSE_OVERDUE_DAYS,
    patina,
  };
}

export function isBenefitOverdue(benefit: Benefit, now: Date): boolean {
  return !benefit.doneAt && new Date(benefit.dueAt).getTime() < now.getTime();
}

export function isBenefitDueSoon(benefit: Benefit, now: Date): boolean {
  if (benefit.doneAt) return false;
  const dueMs = new Date(benefit.dueAt).getTime();
  const nowMs = now.getTime();
  return dueMs >= nowMs && dueMs <= nowMs + BENEFIT_DUE_SOON_DAYS * 86_400_000;
}

export function formatMoney(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}
