import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  ErrorPanel,
  InlineError,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Toast,
  Tr,
} from '@x10/shared/ui';

import { useGalaData } from '../components/useGalaData';
import { formatMoney } from '../domain/rules';
import { canManageSponsor, isTreasurer, lapseSponsor, markSponsorPaid } from '../domain/store';
import type { Schema } from '../model';

export function AgeingPage() {
  const { store } = useApp<Schema>();
  const { state, snapshot, actor, reload } = useGalaData(5000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (state.error) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <ErrorPanel error={state.error} onRetry={reload} />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <DataState state={state} isEmpty={(d) => d === null}>
          {() => <div />}
        </DataState>
      </div>
    );
  }

  const invoiced = snapshot.ageing.filter((a) => a.sponsor.status === 'invoiced');
  const b0 = invoiced.filter((a) => a.bucket === '0-30');
  const b31 = invoiced.filter((a) => a.bucket === '31-60');
  const b61 = invoiced.filter((a) => a.bucket === '61-90');
  const b90 = invoiced.filter((a) => a.bucket === '90+');

  const sum = (list: typeof invoiced) => list.reduce((s, a) => s + a.sponsor.pledged, 0);

  const handleMarkPaid = async (sponsorId: string, org: string) => {
    setError(null);
    setBusy(true);
    try {
      await markSponsorPaid(store, sponsorId, actor);
      await reload();
      setToast(`Marked ${org} paid in full`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not mark paid.');
    } finally {
      setBusy(false);
    }
  };

  const handleLapse = async (sponsorId: string, org: string) => {
    setError(null);
    setBusy(true);
    try {
      await lapseSponsor(store, sponsorId, actor);
      await reload();
      setToast(`Lapsed ${org} — seats and exclusivity reopened`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not lapse sponsor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <PageHeader
        title="Invoice Ageing"
        subtitle="Track unpaid invoices by days past due, mark paid (Treasurer), or lapse to reopen exclusivity"
      />

      <StatStrip columns={4}>
        <Stat label="0–30 days" value={formatMoney(sum(b0))} hint={`${b0.length} invoices`} />
        <Stat label="31–60 days" value={formatMoney(sum(b31))} hint={`${b31.length} invoices`} tone={b31.length > 0 ? 'warn' : 'ok'} />
        <Stat
          label="61–90 days"
          value={<span data-testid="bucket-61-90">{formatMoney(sum(b61))}</span>}
          hint={`${b61.length} invoices`}
          tone={b61.length > 0 ? 'bad' : 'ok'}
        />
        <Stat label="90+ days" value={formatMoney(sum(b90))} hint={`${b90.length} eligible to lapse`} tone={b90.length > 0 ? 'bad' : 'ok'} />
      </StatStrip>

      {error && <InlineError error={error} />}

      <Card className="p-0 overflow-hidden">
        <TableWrap label="Unpaid invoices ageing schedule">
          <Table>
            <thead>
              <Tr>
                <Th>Sponsor</Th>
                <Th>Owner</Th>
                <Th numeric>Amount</Th>
                <Th>Due date</Th>
                <Th>Bucket</Th>
                <Th>Actions</Th>
              </Tr>
            </thead>
            <tbody>
              {invoiced.map((a) => {
                const canPay = isTreasurer(actor);
                const canLapse = canManageSponsor(actor, a.sponsor) || canPay;
                return (
                  <Tr key={a.sponsor.id} data-testid={`ageing-row-${a.sponsor.id}`}>
                    <Td className="font-medium text-fg">{a.sponsor.org}</Td>
                    <Td muted>{a.sponsor.ownerName}</Td>
                    <Td numeric>{formatMoney(a.sponsor.pledged)}</Td>
                    <Td muted className="font-mono text-xs">
                      {a.sponsor.dueAt ? new Date(a.sponsor.dueAt).toLocaleDateString() : '—'}
                    </Td>
                    <Td>
                      <Badge
                        tone={
                          a.bucket === '61-90' || a.bucket === '90+'
                            ? 'bad'
                            : a.bucket === '31-60'
                              ? 'warn'
                              : 'neutral'
                        }
                      >
                        {a.daysOverdue > 0 ? `${a.daysOverdue}d (${a.bucket})` : 'Current'}
                      </Badge>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy || !canPay}
                          icon={<CheckCircle2 className="size-3.5" />}
                          onClick={() => handleMarkPaid(a.sponsor.id, a.sponsor.org)}
                        >
                          Mark paid
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy || !canLapse}
                          icon={<XCircle className="size-3.5" />}
                          onClick={() => handleLapse(a.sponsor.id, a.sponsor.org)}
                          data-testid={`lapse-btn-${a.sponsor.org}`}
                        >
                          Lapse
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
