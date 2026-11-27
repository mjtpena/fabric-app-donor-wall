# Donor Wall

Manage charity gala sponsorships as enforceable obligations: tiers with seat and benefit entitlements, category exclusivity, invoice ageing, deliverables with proof, and net-raised receipts that deduct fair value.

![Screenshot](apps/donor-wall/docs/screenshot.png)


## This repository

```text
apps/donor-wall/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

Charity gala sponsor lists routinely live in spreadsheets where two banks get promised the exclusive banking slot, a platinum logo is missing on print day, and a 60-day overdue invoice goes unnoticed. Donor Wall enforces five core rules:

1. **Tier fit & upgrade nudge:** `pledged ≥ tier.minAmount` else saving is blocked with the shortfall; pledges within 10% below the next tier's minimum display an upgrade nudge with the exact dollar gap.
2. **Category exclusivity:** where a tier is `exclusiveCategory`, two non-lapsed sponsors in the same category and tier conflict and the second is blocked; lapsing the first reopens the slot.
3. **Seat & table limits:** sponsor seats equal `tier.seats`; `Σ active sponsor seats + ticketed seats ≤ tables × seatsPerTable`; no table may exceed `seatsPerTable`; lapsed sponsors free their seats.
4. **Net raised & deductible gift:** `net raised = Σ paid pledged − paid seats × costPerHead`; each sponsor's charitable receipt shows `deductible gift = max(0, pledged − seats × ticketPrice)`.
5. **Ageing & deliverables:** unpaid invoices are bucketed `0–30`, `31–60`, `61–90`, and `90+` days past `dueAt`; benefits past `dueAt` without `doneAt` are flagged overdue.

## What it looks like

The home centrepiece is a polished stone wall mounted with brushed metallic plaques (SVG filters and bevels) arranged by tier from wide Platinum plaques down to compact Bronze plates. Paid and fully delivered plaques carry a subtle highlight sheen; overdue invoices dull to a green-brown patina in proportion to days overdue; prospects appear as dashed outlines; lapsed plaques hang unscrewed by a single screw; and a row of blank outlines at the foot of the wall shows dollars remaining to the gala target.

- **Lenses (keys 1–5):** Payment, Benefits, Ageing, Category, Owner.
- **View as (key V):** Sponsorship Lead (all plaques) or Relationship Owner (my sponsors highlighted).
- **Tools:** **Donor Wall**, **Engraver** (add sponsor with live checks), **Polish** (tick benefits with evidence), **Table Plan** (assign sponsor seats), **Receipt Book** (printable deductible-gift receipts), and **Ageing** (invoice buckets, mark paid, lapse).
- **Fallbacks:** Native responsive SVG with full keyboard accessibility, `prefers-reduced-motion` support, and an accessible **List** view (`L`).

## Prerequisites

- Microsoft Fabric workspace with the Fabric Apps workload enabled on a capacity
- Edit permission on the workspace
- Node.js 20+
- Optional: guest access for external committee members or gala treasurers

## Run locally

Install workspace dependencies once at the repo root (`npm install`), then from `apps/donor-wall/`:

```bash
npm run dev          # Demo mode on http://localhost:5277 (deterministic seed + persona switcher)
npm run dev:fabric   # Local Fabric-backed Rayfin dev server
```

## Deploy to Fabric

```bash
npx rayfin up --workspace-id <workspace-id>
```

## Seed & admin setup

```bash
npm run seed:fabric -- --admin-email you@org.com
```

The first persona (`Sponsorship Lead`) is the admin role for gala and tier configuration.

## How it works

| Entity | Purpose | Row-level security (DAB) |
| --- | --- | --- |
| `Gala` | Gala date, tables, seats per table, ticket price, cost per head, target | Read all authenticated; create/update/delete `claims.sub.eq(item.leadSub)` |
| `Tier` | Tier minimum, seats, max sponsors, `exclusiveCategory`, logo & speaking slots | Read all authenticated; create/update/delete `claims.sub.eq(item.leadSub)` |
| `Sponsor` | Org, category, tier, pledge, status, invoice/due/paid dates, table, owner | Read all authenticated; create/update/delete `claims.sub.eq(item.ownerSub)` |
| `Benefit` | Deliverable kind, due date, completion date, evidence | Read all authenticated; create/update/delete `claims.sub.eq(item.ownerSub)` |

All data access goes through `src/domain/store.ts` (`DataStore`) with pure rules in `src/domain/rules.ts` and constants in `src/domain/config.ts`.

## Known limits

- DAB row-level policies enforce `ownerSub` on `Sponsor` and `Benefit`. Cross-owner actions by the Sponsorship Lead and `paid` transitions by the Treasurer are enforced in domain functions (`canManageSponsor`, `isTreasurer` in `src/domain/store.ts`); pair with a Rayfin User Data Function if strict database-level treasurer separation is required.
- Charitable receipt calculations support gala administration and do not constitute formal tax or legal advice.

## Later

- PDF batch export for all paid sponsor receipts
- Automated email reminders for 30/60/90-day overdue invoices
- Programme print-pack checklist export

## Gallery

**Title:** 12 Days of Fabric Apps: Day 5.5 – Donor Wall

**Blurb:** Charity gala spreadsheets make it easy to double-book an exclusive banking sponsor or miss a sixty-day overdue invoice before the programme goes to print. Donor Wall renders every sponsor as an engraved brass plaque on a polished stone wall, showing payment lustre, overdue patina, benefit ticks, and the gap to target at a glance. Built for AI at Work on Microsoft Fabric, it enforces tier minimums, category exclusivity, table capacity, and fair-value tax receipts in one place.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
