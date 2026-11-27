import { useState } from 'react';

import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Card,
  DataState,
  ErrorPanel,
  InlineError,
  PageHeader,
  Select,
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
import { assignSponsorTable, canManageSponsor } from '../domain/store';
import type { Schema } from '../model';

export function TablePlanPage() {
  const { store } = useApp<Schema>();
  const { state, snapshot, actor, reload } = useGalaData(5000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (state.error) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <ErrorPanel error={state.error} onRetry={reload} />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <DataState state={state} isEmpty={(d) => d === null}>
          {() => <div />}
        </DataState>
      </div>
    );
  }

  const { gala, tiers, sponsors, seats } = snapshot;
  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  const activeSponsors = sponsors.filter((s) => s.status !== 'lapsed');
  const tablesAllocated = seats.tableCounts.size;

  const handleAssign = async (sponsorId: string, val: string) => {
    setError(null);
    setBusy(true);
    try {
      const tableNo = val === '' ? null : Number(val);
      await assignSponsorTable(store, sponsorId, tableNo, actor);
      await reload();
      setToast(tableNo ? `Assigned to Table ${tableNo}` : 'Unassigned table');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update table.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <PageHeader
        title="Table Plan"
        subtitle={`${gala.galaName} · ${gala.tables} tables × ${gala.seatsPerTable} seats per table`}
      />

      <StatStrip columns={4}>
        <Stat label="Tables allocated" value={`${tablesAllocated}/${gala.tables}`} tone="brand" />
        <Stat label="Sponsor seats" value={seats.sponsorSeats} hint="Lapsed sponsors excluded" />
        <Stat label="Ticketed seats" value={seats.ticketedSeats} hint="General admission" />
        <Stat
          label="Remaining capacity"
          value={seats.remainingSeats}
          hint={`of ${seats.roomCapacity} room seats`}
          tone={seats.remainingSeats < 10 ? 'warn' : 'ok'}
        />
      </StatStrip>

      {error && (
        <div data-testid="table-plan-error">
          <InlineError error={error} />
        </div>
      )}

      {/* Visual 16-table ballroom grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
        {Array.from({ length: gala.tables }, (_, idx) => {
          const tableNo = idx + 1;
          const used = seats.tableCounts.get(tableNo) ?? 0;
          const seated = activeSponsors.filter((s) => s.tableNo === tableNo);
          const full = used >= gala.seatsPerTable;
          const over = used > gala.seatsPerTable;
          return (
            <Card key={tableNo} className="p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-fg">Table {tableNo}</span>
                <Badge tone={over ? 'bad' : full ? 'warn' : used > 0 ? 'ok' : 'neutral'}>
                  {used}/{gala.seatsPerTable}
                </Badge>
              </div>
              <div className="mt-2 min-h-[28px] space-y-0.5 text-xs text-muted">
                {seated.length === 0 ? (
                  <span className="text-faint">Open / ticketed</span>
                ) : (
                  seated.map((s) => (
                    <div key={s.id} className="truncate font-medium text-fg">
                      {s.org} ({tierMap.get(s.tierId)?.seats ?? 0})
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-0 overflow-hidden">
        <TableWrap label="Assign sponsor seats to tables">
          <Table>
            <thead>
              <Tr>
                <Th>Sponsor</Th>
                <Th>Tier</Th>
                <Th numeric>Seats</Th>
                <Th>Status</Th>
                <Th>Table</Th>
              </Tr>
            </thead>
            <tbody>
              {activeSponsors.map((sp) => {
                const tier = tierMap.get(sp.tierId);
                const editable = canManageSponsor(actor, sp);
                return (
                  <Tr key={sp.id}>
                    <Td className="font-medium text-fg">{sp.org}</Td>
                    <Td>{tier?.tierName ?? '—'}</Td>
                    <Td numeric>{tier?.seats ?? 0}</Td>
                    <Td>
                      <Badge tone={sp.status === 'paid' ? 'ok' : 'neutral'}>{sp.status}</Badge>
                    </Td>
                    <Td>
                      <Select
                        aria-label={`Table for ${sp.org}`}
                        value={sp.tableNo == null ? '' : String(sp.tableNo)}
                        disabled={busy || !editable}
                        onChange={(e) => handleAssign(sp.id, e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {Array.from({ length: gala.tables }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={String(n)}>
                            Table {n} ({seats.tableCounts.get(n) ?? 0}/{gala.seatsPerTable})
                          </option>
                        ))}
                      </Select>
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
