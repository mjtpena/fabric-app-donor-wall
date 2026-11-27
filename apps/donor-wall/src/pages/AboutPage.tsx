import { Callout, Card, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import {
  BENEFIT_DUE_SOON_DAYS,
  DEFAULT_TICKETED_SEATS,
  LAPSE_OVERDUE_DAYS,
  UPGRADE_NUDGE_RATIO,
} from '../domain/config';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <PageHeader
        title="About Donor Wall"
        subtitle="Charity gala sponsorship obligations, exclusivity & deductible receipts"
      />

      <Card className="space-y-3 p-5 text-sm leading-relaxed text-fg">
        <p>
          <strong>Donor Wall</strong> turns gala sponsorship spreadsheets into enforceable obligations:
          tier minimums with upgrade nudges, category exclusivity, seat and table capacity limits,
          deliverables with proof, invoice ageing, and charitable receipts that deduct fair value.
        </p>
        <p className="text-muted">
          The brass donor wall maps every sponsor plaque to its live payment, patina, and deliverable
          state. Use <strong>Engraver</strong> to add sponsors, <strong>Polish</strong> to record
          deliverable proof, <strong>Table Plan</strong> to seat sponsors without overbooking,{' '}
          <strong>Receipt Book</strong> for printable deductible-gift receipts, and{' '}
          <strong>Ageing</strong> to chase overdue invoices.
        </p>
      </Card>

      <Section title="Sponsorship rules &amp; thresholds">
        <TableWrap label="Donor Wall rules">
          <Table density="compact">
            <thead>
              <Tr>
                <Th>Rule</Th>
                <Th>Formula / Enforcement</Th>
                <Th>Default</Th>
              </Tr>
            </thead>
            <tbody>
              <Tr>
                <Td className="font-medium text-fg">1. Tier fit &amp; nudge</Td>
                <Td muted>pledged ≥ tier.minAmount; upgrade nudge within window below next tier</Td>
                <Td numeric>{Math.round(UPGRADE_NUDGE_RATIO * 100)}% window</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">2. Exclusivity</Td>
                <Td muted>One active (non-lapsed) sponsor per category on exclusive tiers</Td>
                <Td numeric>Blocked on save</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">3. Seats &amp; tables</Td>
                <Td muted>Σ sponsor seats + ticketed seats ≤ room; table ≤ seatsPerTable</Td>
                <Td numeric>{DEFAULT_TICKETED_SEATS} ticketed</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">4. Net raised &amp; receipt</Td>
                <Td muted>Net = paid − seats×costPerHead; Deductible = max(0, pledged − seats×ticketPrice)</Td>
                <Td numeric>Fair value deducted</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">5. Ageing &amp; lapse</Td>
                <Td muted>Buckets 0–30, 31–60, 61–90, 90+; lapse frees seats &amp; exclusivity</Td>
                <Td numeric>{LAPSE_OVERDUE_DAYS}d · {BENEFIT_DUE_SOON_DAYS}d alert</Td>
              </Tr>
            </tbody>
          </Table>
        </TableWrap>
      </Section>

      <Callout tone="info" title="Gala administration support only">
        Donor Wall calculates fair-value deductions and deductible gift figures to support charity gala
        administration. It does not constitute formal tax, accounting, or legal advice; confirm local
        charitable receipting rules with your treasurer or auditor.
      </Callout>
    </div>
  );
}
