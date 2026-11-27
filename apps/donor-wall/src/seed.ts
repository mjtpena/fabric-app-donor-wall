import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { BenefitKind, Schema, SponsorStatus } from './model';

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const lead = ctx.personas[0];
  const relOwner = ctx.personas[1] ?? lead;

  const galas = store.repo('Gala');
  const tiers = store.repo('Tier');
  const sponsors = store.repo('Sponsor');
  const benefits = store.repo('Benefit');

  const dayMs = 86_400_000;
  const daysFromNow = (d: number) => new Date(ctx.now.getTime() + d * dayMs).toISOString();

  // Gala in 38 days, 16 tables × 10 seats, target $250,000
  const gala = await galas.create({
    galaName: 'Winter Hearth Charity Gala',
    galaDate: daysFromNow(38),
    tables: 16,
    seatsPerTable: 10,
    ticketPrice: 250,
    costPerHead: 115,
    target: 250000,
    leadSub: lead.sub,
  });

  // 3 tiers
  const platinum = await tiers.create({
    galaId: gala.id,
    leadSub: lead.sub,
    tierName: 'Platinum',
    minAmount: 40000,
    seats: 10,
    maxSponsors: 3,
    exclusiveCategory: true,
    logoSlot: 'stage',
    speakingSlot: true,
  });

  const gold = await tiers.create({
    galaId: gala.id,
    leadSub: lead.sub,
    tierName: 'Gold',
    minAmount: 20000,
    seats: 10,
    maxSponsors: 5,
    exclusiveCategory: true,
    logoSlot: 'banner',
    speakingSlot: false,
  });

  const bronze = await tiers.create({
    galaId: gala.id,
    leadSub: lead.sub,
    tierName: 'Bronze',
    minAmount: 7500,
    seats: 5,
    maxSponsors: 10,
    exclusiveCategory: false,
    logoSlot: 'programme',
    speakingSlot: false,
  });

  // 14 sponsors:
  // - 1 exclusivity conflict (Harbour Trust Bank + Meridian Private Bank both Platinum Banking)
  // - 2 prospects
  // - 1 lapsed
  // - 2 invoices past 30 days (38d and 44d overdue)
  // - 1 invoice past 60 days (61d overdue -> 61-90 bucket, AC5!)
  // - Total committed = $215,000 (86.0% of $250,000 target!)
  // - 12 of 16 tables allocated (tables 1..12)
  const sponsorSpecs: Array<{
    org: string;
    category: string;
    tierId: string;
    pledged: number;
    status: SponsorStatus;
    invoicedOffset?: number;
    dueOffset?: number;
    paidOffset?: number;
    tableNo: number | null;
    ownerIsLead: boolean;
    benefitKinds: BenefitKind[];
  }> = [
    // Platinum (2 active in Banking = exclusivity conflict!)
    {
      org: 'Harbour Trust Bank',
      category: 'Banking',
      tierId: platinum.id,
      pledged: 45000,
      status: 'paid',
      invoicedOffset: -60,
      dueOffset: -30,
      paidOffset: -35,
      tableNo: 1,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'screen-logo', 'speech'],
    },
    {
      org: 'Meridian Private Bank',
      category: 'Banking',
      tierId: platinum.id,
      pledged: 40000,
      status: 'pledged',
      tableNo: 2,
      ownerIsLead: false,
      benefitKinds: ['seats', 'programme-logo', 'screen-logo', 'speech'],
    },
    // Gold (4 active + 1 lapsed)
    {
      org: 'Northwind Maritime',
      category: 'Logistics',
      tierId: gold.id,
      pledged: 24000,
      status: 'paid',
      invoicedOffset: -50,
      dueOffset: -20,
      paidOffset: -25,
      tableNo: 3,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'screen-logo', 'table-sign'],
    },
    {
      org: 'Crescent Energy',
      category: 'Energy',
      tierId: gold.id,
      pledged: 22000,
      status: 'invoiced',
      invoicedOffset: -91,
      dueOffset: -61, // 61 days overdue -> 61-90 bucket (AC5)
      tableNo: 4,
      ownerIsLead: false,
      benefitKinds: ['seats', 'programme-logo', 'table-sign', 'mc-mention'],
    },
    {
      org: 'Bayside Health Group',
      category: 'Healthcare',
      tierId: gold.id,
      pledged: 21000,
      status: 'invoiced',
      invoicedOffset: -74,
      dueOffset: -44, // 44 days overdue -> 31-60 bucket
      tableNo: 5,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'table-sign'],
    },
    {
      org: 'Silverline Aviation',
      category: 'Aviation',
      tierId: gold.id,
      pledged: 20000,
      status: 'paid',
      invoicedOffset: -45,
      dueOffset: -15,
      paidOffset: -18,
      tableNo: 6,
      ownerIsLead: false,
      benefitKinds: ['seats', 'programme-logo', 'social-post'],
    },
    {
      org: 'Vanguard Freight',
      category: 'Freight',
      tierId: gold.id,
      pledged: 20000,
      status: 'lapsed',
      invoicedOffset: -125,
      dueOffset: -95,
      tableNo: null,
      ownerIsLead: true,
      benefitKinds: [],
    },
    // Bronze (5 active + 2 prospects = 7; total 14 sponsors)
    {
      org: 'Oakridge Law Partners',
      category: 'Legal',
      tierId: bronze.id,
      pledged: 10000,
      status: 'paid',
      invoicedOffset: -40,
      dueOffset: -10,
      paidOffset: -14,
      tableNo: 7,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'table-sign'],
    },
    {
      org: 'Kestrel Telecom',
      category: 'Telecom',
      tierId: bronze.id,
      pledged: 9000,
      status: 'invoiced',
      invoicedOffset: -68,
      dueOffset: -38, // 38 days overdue -> 31-60 bucket
      tableNo: 8,
      ownerIsLead: false,
      benefitKinds: ['seats', 'programme-logo', 'social-post'],
    },
    {
      org: 'Loomis Culinary',
      category: 'Hospitality',
      tierId: bronze.id,
      pledged: 8500,
      status: 'paid',
      invoicedOffset: -32,
      dueOffset: -2,
      paidOffset: -8,
      tableNo: 9,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'mc-mention'],
    },
    {
      org: 'Redwood Timber Co',
      category: 'Materials',
      tierId: bronze.id,
      pledged: 8000,
      status: 'invoiced',
      invoicedOffset: -12,
      dueOffset: 18, // Current
      tableNo: 10,
      ownerIsLead: false,
      benefitKinds: ['seats', 'programme-logo', 'table-sign'],
    },
    {
      org: 'Cobalt Cloud Labs',
      category: 'Software',
      tierId: bronze.id,
      pledged: 7500,
      status: 'paid',
      invoicedOffset: -28,
      dueOffset: 2,
      paidOffset: -5,
      tableNo: 11,
      ownerIsLead: true,
      benefitKinds: ['seats', 'programme-logo', 'social-post'],
    },
    // 2 Prospects (total committed above = 45+40+24+22+21+20+10+9+8.5+8+7.5 = 215,000 = 86% of 250,000!)
    {
      org: 'Northstar Robotics',
      category: 'Robotics',
      tierId: bronze.id,
      pledged: 10000,
      status: 'prospect',
      tableNo: 12,
      ownerIsLead: false,
      benefitKinds: ['seats'],
    },
    {
      org: 'Alder & Pine Architects',
      category: 'Architecture',
      tierId: bronze.id,
      pledged: 8000,
      status: 'prospect',
      tableNo: null,
      ownerIsLead: true,
      benefitKinds: [],
    },
  ];

  // Create 38 benefits total (sum of benefitKinds above = 4+4+4+4+3+3+0+3+3+3+3+3+1+0 = 38!),
  // with exactly 4 overdue (dueAt < now, doneAt = null) and 4 due within 7 days.
  let overdueAssigned = 0;
  let dueSoonAssigned = 0;
  let benefitIdx = 0;

  for (const spec of sponsorSpecs) {
    const ownerSub = spec.ownerIsLead ? lead.sub : relOwner.sub;
    const ownerName = spec.ownerIsLead ? lead.name : relOwner.name;

    const sp = await sponsors.create({
      galaId: gala.id,
      org: spec.org,
      category: spec.category,
      tierId: spec.tierId,
      pledged: spec.pledged,
      status: spec.status,
      invoicedAt: spec.invoicedOffset != null ? daysFromNow(spec.invoicedOffset) : null,
      dueAt: spec.dueOffset != null ? daysFromNow(spec.dueOffset) : null,
      paidAt: spec.paidOffset != null ? daysFromNow(spec.paidOffset) : null,
      tableNo: spec.tableNo,
      ownerSub,
      ownerName,
    });

    for (const kind of spec.benefitKinds) {
      benefitIdx++;
      let dueAt = daysFromNow(14 + (benefitIdx % 18));
      let doneAt: string | null = null;
      let evidence: string | null = null;

      if (spec.status === 'paid' && kind !== 'mc-mention') {
        // Paid sponsors have polished, completed benefits
        dueAt = daysFromNow(-5);
        doneAt = daysFromNow(-7);
        evidence = `Verified ${kind} asset on file`;
      } else if (overdueAssigned < 4 && (kind === 'programme-logo' || kind === 'speech')) {
        dueAt = daysFromNow(-(2 + overdueAssigned * 2));
        doneAt = null;
        overdueAssigned++;
      } else if (dueSoonAssigned < 4 && !doneAt) {
        dueAt = daysFromNow(2 + dueSoonAssigned);
        doneAt = null;
        dueSoonAssigned++;
      }

      await benefits.create({
        sponsorId: sp.id,
        galaId: gala.id,
        ownerSub,
        kind,
        dueAt,
        doneAt,
        evidence,
      });
    }
  }
}
