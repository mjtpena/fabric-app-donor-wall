import { describe, expect, it } from 'vitest';

import type { Benefit, Gala, Sponsor, Tier } from '../model';
import {
  checkTierFit,
  computeFinancials,
  computeReceipt,
  computeSeatAllocation,
  computeSponsorAgeing,
  findExclusivityConflictForCandidate,
  isBenefitOverdue,
} from './rules';

const gala: Gala = {
  id: 'gala-1',
  galaName: 'Winter Hearth Charity Gala',
  galaDate: '2026-12-28T19:00:00.000Z',
  tables: 16,
  seatsPerTable: 10,
  ticketPrice: 250,
  costPerHead: 115,
  target: 250000,
  leadSub: 'demo-lead',
};

const tiers: Tier[] = [
  {
    id: 't-plat',
    galaId: 'gala-1',
    leadSub: 'demo-lead',
    tierName: 'Platinum',
    minAmount: 40000,
    seats: 10,
    maxSponsors: 3,
    exclusiveCategory: true,
    logoSlot: 'stage',
    speakingSlot: true,
  },
  {
    id: 't-gold',
    galaId: 'gala-1',
    leadSub: 'demo-lead',
    tierName: 'Gold',
    minAmount: 20000,
    seats: 10,
    maxSponsors: 5,
    exclusiveCategory: true,
    logoSlot: 'banner',
    speakingSlot: false,
  },
  {
    id: 't-bronze',
    galaId: 'gala-1',
    leadSub: 'demo-lead',
    tierName: 'Bronze',
    minAmount: 7500,
    seats: 5,
    maxSponsors: 10,
    exclusiveCategory: false,
    logoSlot: 'programme',
    speakingSlot: false,
  },
];

describe('Rule 1: Tier fit & upgrade nudge', () => {
  it('AC1: blocks pledge below tier minimum with exact shortfall', () => {
    const res = checkTierFit(18500, tiers[1], tiers);
    expect(res.ok).toBe(false);
    expect(res.shortfall).toBe(1500);
  });

  it('AC1: shows upgrade nudge when within 10% below next tier minimum', () => {
    const res = checkTierFit(37000, tiers[1], tiers);
    expect(res.ok).toBe(true);
    expect(res.upgradeNudge).toEqual({
      nextTierId: 't-plat',
      nextTierName: 'Platinum',
      gap: 3000,
    });
  });

  it('does not show nudge when more than 10% below next tier', () => {
    const res = checkTierFit(30000, tiers[1], tiers);
    expect(res.ok).toBe(true);
    expect(res.upgradeNudge).toBeNull();
  });
});

describe('Rule 2: Category exclusivity', () => {
  const bank1: Sponsor = {
    id: 'sp-1',
    galaId: 'gala-1',
    org: 'Harbour Trust Bank',
    category: 'Banking',
    tierId: 't-plat',
    pledged: 45000,
    status: 'paid',
    invoicedAt: null,
    dueAt: null,
    paidAt: null,
    tableNo: 1,
    ownerSub: 'demo-lead',
    ownerName: 'Clara Sterling',
  };

  it('AC2: rejects second non-lapsed sponsor in same exclusive category & tier', () => {
    const conflict = findExclusivityConflictForCandidate(
      { tierId: 't-plat', category: 'banking', status: 'pledged' },
      tiers[0],
      [bank1],
    );
    expect(conflict?.id).toBe('sp-1');
  });

  it('AC2: allows second sponsor once the first is lapsed', () => {
    const conflict = findExclusivityConflictForCandidate(
      { tierId: 't-plat', category: 'Banking', status: 'pledged' },
      tiers[0],
      [{ ...bank1, status: 'lapsed' }],
    );
    expect(conflict).toBeNull();
  });
});

describe('Rule 3: Seats & table capacity', () => {
  it('AC3: frees lapsed seats and detects overbooked tables', () => {
    const sponsors: Sponsor[] = [
      {
        id: 's1',
        galaId: 'gala-1',
        org: 'A',
        category: 'Tech',
        tierId: 't-plat',
        pledged: 40000,
        status: 'paid',
        invoicedAt: null,
        dueAt: null,
        paidAt: null,
        tableNo: 1,
        ownerSub: 'demo-lead',
        ownerName: 'Clara',
      },
      {
        id: 's2',
        galaId: 'gala-1',
        org: 'B',
        category: 'Law',
        tierId: 't-bronze',
        pledged: 8000,
        status: 'paid',
        invoicedAt: null,
        dueAt: null,
        paidAt: null,
        tableNo: 1,
        ownerSub: 'demo-lead',
        ownerName: 'Clara',
      },
      {
        id: 's3',
        galaId: 'gala-1',
        org: 'C',
        category: 'Retail',
        tierId: 't-plat',
        pledged: 40000,
        status: 'lapsed',
        invoicedAt: null,
        dueAt: null,
        paidAt: null,
        tableNo: 2,
        ownerSub: 'demo-lead',
        ownerName: 'Clara',
      },
    ];
    const alloc = computeSeatAllocation(gala, sponsors, tiers, 20);
    expect(alloc.sponsorSeats).toBe(15); // 10 + 5, lapsed s3 excluded
    expect(alloc.totalUsed).toBe(35);
    expect(alloc.overbookedTables).toEqual([1]); // 15 > 10
  });
});

describe('Rule 4: Receipt deductible gift & net raised', () => {
  it('AC4: computes fair value and deductible gift accurately', () => {
    const sp: Sponsor = {
      id: 's1',
      galaId: 'gala-1',
      org: 'Northwind Maritime',
      category: 'Logistics',
      tierId: 't-plat',
      pledged: 42000,
      status: 'paid',
      invoicedAt: null,
      dueAt: null,
      paidAt: null,
      tableNo: 1,
      ownerSub: 'demo-lead',
      ownerName: 'Clara',
    };
    const r = computeReceipt(sp, tiers[0], gala);
    expect(r.fairValue).toBe(2500); // 10 * 250
    expect(r.deductibleGift).toBe(39500); // 42000 - 2500

    const fin = computeFinancials(gala, [sp], tiers);
    expect(fin.netRaised).toBe(40850); // 42000 - 10 * 115
  });
});

describe('Rule 5: Ageing buckets & overdue benefits', () => {
  it('AC5: places a 61-day overdue invoice in 61-90 with visible patina', () => {
    const now = new Date('2026-11-20T09:00:00.000Z');
    const dueAt = new Date(now.getTime() - 61 * 86_400_000).toISOString();
    const sp: Sponsor = {
      id: 's-late',
      galaId: 'gala-1',
      org: 'Crescent Energy',
      category: 'Energy',
      tierId: 't-gold',
      pledged: 22000,
      status: 'invoiced',
      invoicedAt: new Date(now.getTime() - 91 * 86_400_000).toISOString(),
      dueAt,
      paidAt: null,
      tableNo: 5,
      ownerSub: 'demo-owner',
      ownerName: 'Devon Hart',
    };
    const ageing = computeSponsorAgeing(sp, now);
    expect(ageing.daysOverdue).toBe(61);
    expect(ageing.bucket).toBe('61-90');
    expect(ageing.patina).toBeGreaterThan(0.7);
    expect(ageing.canLapse).toBe(false);
  });

  it('detects overdue incomplete benefits', () => {
    const now = new Date('2026-11-20T09:00:00.000Z');
    const b: Benefit = {
      id: 'b1',
      sponsorId: 's1',
      galaId: 'gala-1',
      ownerSub: 'demo-lead',
      kind: 'programme-logo',
      dueAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      doneAt: null,
      evidence: null,
    };
    expect(isBenefitOverdue(b, now)).toBe(true);
    expect(isBenefitOverdue({ ...b, doneAt: now.toISOString() }, now)).toBe(false);
  });
});
