import { useState } from 'react';
import { Printer } from 'lucide-react';

import {
  Badge,
  Button,
  Card,
  DataState,
  ErrorPanel,
  FilterSelect,
  PageHeader,
} from '@x10/shared/ui';

import { useGalaData } from '../components/useGalaData';
import { computeReceipt, formatMoney } from '../domain/rules';

export function ReceiptBookPage() {
  const { state, snapshot, reload } = useGalaData(15000);
  const [selectedSponsorId, setSelectedSponsorId] = useState<string>('');

  if (state.error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <ErrorPanel error={state.error} onRetry={reload} />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <DataState state={state} isEmpty={(d) => d === null}>
          {() => <div />}
        </DataState>
      </div>
    );
  }

  const { gala, tiers, sponsors } = snapshot;
  const eligible = sponsors.filter((s) => s.status !== 'prospect' && s.status !== 'lapsed');
  const sponsor = eligible.find((s) => s.id === selectedSponsorId) ?? eligible[0];
  const tier = tiers.find((t) => t.id === sponsor?.tierId);

  if (!sponsor || !tier) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-sm text-muted">
        No eligible sponsors for receipts yet.
      </div>
    );
  }

  const receipt = computeReceipt(sponsor, tier, gala);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="x-noprint">
        <PageHeader
          title="Receipt Book"
          subtitle="Printable charitable sponsorship receipts separating fair value from deductible gift"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <FilterSelect
                label="Sponsor"
                value={sponsor.id}
                onChange={setSelectedSponsorId}
                options={eligible.map((s) => ({ value: s.id, label: s.org }))}
              />
              <Button variant="primary" icon={<Printer className="size-4" />} onClick={() => window.print()}>
                Print receipt
              </Button>
            </div>
          }
        />
      </div>

      <Card className="border-2 border-fg/15 p-6 sm:p-10" data-testid="receipt-sheet">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-muted">
              Charitable Sponsorship Tax Receipt
            </div>
            <h2 className="mt-1 font-serif text-3xl text-fg">{gala.galaName}</h2>
            <p className="mt-1 text-sm text-muted">
              Gala date: {new Date(gala.galaDate).toLocaleDateString()} · Issued to{' '}
              <strong className="text-fg">{receipt.org}</strong>
            </p>
          </div>
          <Badge tone={sponsor.status === 'paid' ? 'ok' : 'warn'} size="md">
            {sponsor.status === 'paid' ? 'Paid in full' : `Status: ${sponsor.status}`}
          </Badge>
        </div>

        <div className="my-6 space-y-3 text-sm">
          <div className="flex items-center justify-between border-b border-line py-2">
            <span className="text-muted">Sponsorship tier</span>
            <span className="font-medium text-fg">
              {receipt.tierName} ({receipt.seats} seats included)
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-line py-2">
            <span className="text-muted">Total sponsorship pledged</span>
            <span className="font-mono text-base font-semibold text-fg num" data-testid="receipt-pledged">
              {formatMoney(receipt.pledged)}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-line py-2">
            <span className="text-muted">
              Less fair value of benefits ({receipt.seats} seats × {formatMoney(receipt.ticketPrice)} ticket)
            </span>
            <span className="font-mono text-base font-semibold text-fg num" data-testid="receipt-fair-value">
              −{formatMoney(receipt.fairValue)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-accent-7 bg-accent-3 px-4 py-3">
            <span className="font-semibold text-accent-12">Net tax-deductible gift</span>
            <span className="font-mono text-2xl font-bold text-accent-12 num" data-testid="receipt-deductible">
              {formatMoney(receipt.deductibleGift)}
            </span>
          </div>
        </div>

        <p className="text-xs text-muted">
          Formula: deductible gift = max(0, pledged − seats × ticket price). Retain this statement for
          charitable contribution records. Supports gala administration; not formal tax advice.
        </p>
      </Card>
    </div>
  );
}
