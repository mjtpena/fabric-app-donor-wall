import { describe, expect, it } from 'vitest';

import { FIXED_NOW, testStore } from '@x10/shared/test';

import { personas } from '../app.config';
import { defs, type Schema } from '../model';
import { seed } from '../seed';
import {
  assignSponsorTable,
  completeBenefit,
  createSponsor,
  lapseSponsor,
  loadGalaSnapshot,
  markSponsorPaid,
  PermissionError,
  RuleError,
  type Actor,
} from './store';

const lead: Actor = { sub: 'demo-lead', name: 'Clara Sterling', isAdmin: true, role: 'Sponsorship Lead' };
const owner: Actor = { sub: 'demo-owner', name: 'Devon Hart', isAdmin: false, role: 'Relationship Owner' };
const treasurer: Actor = { sub: 'demo-treasurer', name: 'Nadia Okafor', isAdmin: false, role: 'Treasurer' };
const viewer: Actor = { sub: 'demo-viewer', name: 'Samir Patel', isAdmin: false, role: 'Viewer' };

async function makeStore() {
  return testStore<Schema>(defs, { personas, fn: seed, now: FIXED_NOW });
}

describe('Donor Wall domain store & permissions', () => {
  it('seeds 3 tiers, 14 sponsors (1 conflict, 2 prospects, 1 lapsed, 1 past 60d), 38 benefits (4 overdue)', async () => {
    const store = await makeStore();
    const snap = (await loadGalaSnapshot(store, FIXED_NOW))!;
    expect(snap.tiers).toHaveLength(3);
    expect(snap.sponsors).toHaveLength(14);
    expect(snap.conflicts).toHaveLength(1);
    expect(snap.sponsors.filter((s) => s.status === 'prospect')).toHaveLength(2);
    expect(snap.sponsors.filter((s) => s.status === 'lapsed')).toHaveLength(1);
    expect(snap.ageing.filter((a) => a.bucket === '31-60')).toHaveLength(2);
    expect(snap.ageing.filter((a) => a.bucket === '61-90')).toHaveLength(1);
    expect(snap.benefits).toHaveLength(38);
    expect(snap.overdueBenefits).toHaveLength(4);
    expect(snap.financials.targetCoverageRatio).toBeCloseTo(0.86, 2);
  });

  it('AC1 & AC2: blocks below-minimum pledge and exclusive-category duplicate, allows after lapsing', async () => {
    const store = await makeStore();
    const snap = (await loadGalaSnapshot(store, FIXED_NOW))!;
    const gold = snap.tiers.find((t) => t.tierName === 'Gold')!;

    await expect(
      createSponsor(
        store,
        { galaId: snap.gala.id, org: 'Underbid Co', category: 'Insurance', tierId: gold.id, pledged: 15000, status: 'pledged' },
        lead,
        FIXED_NOW,
      ),
    ).rejects.toThrow(RuleError);

    // Gold already has an Energy sponsor (Crescent Energy)
    const energySponsor = snap.sponsors.find((s) => s.tierId === gold.id && s.category === 'Energy')!;
    await expect(
      createSponsor(
        store,
        { galaId: snap.gala.id, org: 'Solaris Grid', category: 'Energy', tierId: gold.id, pledged: 22000, status: 'pledged' },
        lead,
        FIXED_NOW,
      ),
    ).rejects.toThrow(RuleError);

    // Lapse Crescent Energy -> Solaris Grid now succeeds!
    await lapseSponsor(store, energySponsor.id, lead);
    const created = await createSponsor(
      store,
      { galaId: snap.gala.id, org: 'Solaris Grid', category: 'Energy', tierId: gold.id, pledged: 22000, status: 'pledged' },
      lead,
      FIXED_NOW,
    );
    expect(created.org).toBe('Solaris Grid');
  });

  it('AC3: prevents assigning a sponsor to a full table', async () => {
    const store = await makeStore();
    const snap = (await loadGalaSnapshot(store, FIXED_NOW))!;
    const platOnTable1 = snap.sponsors.find((s) => s.tableNo === 1)!;
    const otherSponsor = snap.sponsors.find((s) => s.id !== platOnTable1.id && s.status !== 'lapsed')!;
    await expect(assignSponsorTable(store, otherSponsor.id, 1, lead)).rejects.toThrow(RuleError);
  });

  it('enforces Treasurer role for marking paid and owner role for completing benefits', async () => {
    const store = await makeStore();
    const snap = (await loadGalaSnapshot(store, FIXED_NOW))!;
    const invoiced = snap.sponsors.find((s) => s.status === 'invoiced')!;

    await expect(markSponsorPaid(store, invoiced.id, owner, FIXED_NOW)).rejects.toThrow(PermissionError);
    const paid = await markSponsorPaid(store, invoiced.id, treasurer, FIXED_NOW);
    expect(paid.status).toBe('paid');

    const overdue = snap.overdueBenefits[0];
    await expect(completeBenefit(store, overdue.id, 'Sent', viewer, FIXED_NOW)).rejects.toThrow(PermissionError);
    const done = await completeBenefit(store, overdue.id, 'Logo vector approved', lead, FIXED_NOW);
    expect(done.doneAt).not.toBeNull();
  });
});
