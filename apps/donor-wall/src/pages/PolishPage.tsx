import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

import { useApp } from '@x10/shared/runtime';
import {
  Badge,
  Button,
  Card,
  DataState,
  Dialog,
  ErrorPanel,
  Field,
  FilterSelect,
  InlineError,
  Input,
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
import { isBenefitOverdue } from '../domain/rules';
import { completeBenefit } from '../domain/store';
import type { Benefit, Schema } from '../model';

export function PolishPage() {
  const { store } = useApp<Schema>();
  const { state, snapshot, actor, reload } = useGalaData(5000);

  const [filter, setFilter] = useState<'all' | 'pending' | 'overdue' | 'done'>('pending');
  const [target, setTarget] = useState<Benefit | null>(null);
  const [evidence, setEvidence] = useState('');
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

  const now = new Date();
  const sponsorMap = new Map(snapshot.sponsors.map((s) => [s.id, s]));
  const totalDone = snapshot.benefits.filter((b) => b.doneAt).length;

  const filtered = snapshot.benefits.filter((b) => {
    if (filter === 'done') return Boolean(b.doneAt);
    if (filter === 'overdue') return isBenefitOverdue(b, now);
    if (filter === 'pending') return !b.doneAt;
    return true;
  });

  const handleComplete = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!target) return;
    setError(null);
    setBusy(true);
    try {
      await completeBenefit(store, target.id, evidence, actor);
      await reload();
      setToast('Benefit ticked and polished on the wall');
      setTarget(null);
      setEvidence('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update deliverable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <PageHeader
        title="Polish Deliverables"
        subtitle="Track logos, speeches, signage and social mentions with evidence"
        actions={
          <FilterSelect
            label="Filter"
            value={filter}
            onChange={(v) => setFilter(v as typeof filter)}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'done', label: 'Completed' },
              { value: 'all', label: 'All benefits' },
            ]}
          />
        }
      />

      <StatStrip columns={3}>
        <Stat label="Completed" value={`${totalDone}/${snapshot.benefits.length}`} tone="ok" />
        <Stat
          label="Overdue"
          value={snapshot.overdueBenefits.length}
          tone={snapshot.overdueBenefits.length > 0 ? 'bad' : 'ok'}
        />
        <Stat label="Due in 7 days" value={snapshot.dueSoonBenefits.length} tone="warn" />
      </StatStrip>

      {error && <InlineError error={error} />}

      <Card className="p-0 overflow-hidden">
        <TableWrap label="Sponsor deliverables">
          <Table>
            <thead>
              <Tr>
                <Th>Sponsor</Th>
                <Th>Deliverable</Th>
                <Th>Due</Th>
                <Th>Status</Th>
                <Th>Action</Th>
              </Tr>
            </thead>
            <tbody>
              {filtered.map((b) => {
                const sp = sponsorMap.get(b.sponsorId);
                const overdue = isBenefitOverdue(b, now);
                const canTick = actor.isAdmin || b.ownerSub === actor.sub;
                return (
                  <Tr key={b.id}>
                    <Td className="font-medium text-fg">{sp?.org ?? 'Unknown'}</Td>
                    <Td className="font-mono text-xs">{b.kind}</Td>
                    <Td muted className="font-mono text-xs">
                      {new Date(b.dueAt).toLocaleDateString()}
                    </Td>
                    <Td>
                      {b.doneAt ? (
                        <Badge tone="ok">Done · {b.evidence}</Badge>
                      ) : overdue ? (
                        <Badge tone="bad">Overdue</Badge>
                      ) : (
                        <Badge tone="neutral">Pending</Badge>
                      )}
                    </Td>
                    <Td>
                      {!b.doneAt ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={!canTick}
                          icon={<Sparkles className="size-3.5" />}
                          onClick={() => {
                            setTarget(b);
                            setEvidence('');
                          }}
                        >
                          Polish
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-ok-text">
                          <CheckCircle2 className="size-3.5" /> Verified
                        </span>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Card>

      <Dialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Record evidence for ${target?.kind ?? 'benefit'}`}
      >
        <form onSubmit={handleComplete} className="space-y-4">
          <Field label="Proof / evidence note" htmlFor="benefit-evidence" required>
            <Input
              id="benefit-evidence"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="e.g. Vector EPS received & placed in print proof p.4"
              maxLength={200}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" busy={busy}>
              Mark delivered
            </Button>
          </div>
        </form>
      </Dialog>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
