import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PenTool, Sparkles } from 'lucide-react';

import { useApp } from '@x10/shared/runtime';
import {
  Button,
  Callout,
  Card,
  DataState,
  ErrorPanel,
  Field,
  InlineError,
  Input,
  PageHeader,
  Select,
  Stat,
  StatStrip,
  Toast,
} from '@x10/shared/ui';

import { useGalaData } from '../components/useGalaData';
import { checkTierFit, findExclusivityConflictForCandidate, formatMoney } from '../domain/rules';
import { canManageSponsor, createSponsor } from '../domain/store';
import type { Schema, SponsorStatus } from '../model';

export function EngraverPage() {
  const { store } = useApp<Schema>();
  const { state, snapshot, actor, reload } = useGalaData(10000);

  const [org, setOrg] = useState('');
  const [category, setCategory] = useState('');
  const [tierId, setTierId] = useState('');
  const [pledged, setPledged] = useState('22000');
  const [status, setStatus] = useState<SponsorStatus>('pledged');
  const [tableNo, setTableNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeTier = useMemo(() => {
    if (!snapshot) return null;
    return snapshot.tiers.find((t) => t.id === tierId) ?? snapshot.tiers[1] ?? snapshot.tiers[0] ?? null;
  }, [snapshot, tierId]);

  const pledgeNum = Number(pledged) || 0;

  const liveFit = useMemo(() => {
    if (!snapshot || !activeTier) return null;
    return checkTierFit(pledgeNum, activeTier, snapshot.tiers);
  }, [snapshot, activeTier, pledgeNum]);

  const liveConflict = useMemo(() => {
    if (!snapshot || !activeTier || !category.trim()) return null;
    return findExclusivityConflictForCandidate(
      { tierId: activeTier.id, category, status },
      activeTier,
      snapshot.sponsors,
    );
  }, [snapshot, activeTier, category, status]);

  if (state.error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <ErrorPanel error={state.error} onRetry={reload} />
      </div>
    );
  }

  if (!snapshot || !activeTier) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <DataState state={state} isEmpty={(d) => d === null}>
          {() => <div />}
        </DataState>
      </div>
    );
  }

  const writable = canManageSponsor(actor);
  const tableNum = tableNo.trim() ? Number(tableNo) : null;
  const blocked = !writable || !liveFit?.ok || Boolean(liveConflict);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createSponsor(
        store,
        {
          galaId: snapshot.gala.id,
          org,
          category,
          tierId: activeTier.id,
          pledged: pledgeNum,
          status,
          tableNo: tableNum,
        },
        actor,
      );
      await reload();
      setToast(`Engraved ${org} (${activeTier.tierName})`);
      setOrg('');
      setCategory('');
      setTableNo('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save sponsor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <PageHeader
        title="Engraver"
        subtitle="Add a sponsor plaque with live tier-fit, exclusivity, and seat checks"
      />

      <StatStrip columns={3}>
        <Stat
          label="Selected tier minimum"
          value={formatMoney(activeTier.minAmount)}
          hint={`${activeTier.seats} seats · ${activeTier.logoSlot} logo`}
        />
        <Stat
          label="Category exclusivity"
          value={activeTier.exclusiveCategory ? 'Exclusive' : 'Open'}
          hint={activeTier.exclusiveCategory ? 'One active sponsor per category' : 'Multiple allowed'}
        />
        <Stat
          label="Remaining room seats"
          value={snapshot.seats.remainingSeats}
          hint={`of ${snapshot.seats.roomCapacity} total`}
        />
      </StatStrip>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Organisation" htmlFor="eng-org" required>
              <Input
                id="eng-org"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                placeholder="e.g. Summit Wealth Partners"
                required
              />
            </Field>
            <Field label="Industry category" htmlFor="eng-cat" required>
              <Input
                id="eng-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Banking, Energy, Logistics"
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Sponsorship tier" htmlFor="eng-tier">
              <Select
                id="eng-tier"
                value={activeTier.id}
                onChange={(e) => setTierId(e.target.value)}
              >
                {snapshot.tiers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tierName} ({formatMoney(t.minAmount)}+)
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Pledged amount ($)" htmlFor="eng-pledged" required>
              <Input
                id="eng-pledged"
                type="number"
                min={0}
                step={500}
                value={pledged}
                onChange={(e) => setPledged(e.target.value)}
                required
              />
            </Field>

            <Field label="Status" htmlFor="eng-status">
              <Select
                id="eng-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SponsorStatus)}
              >
                <option value="prospect">Prospect</option>
                <option value="pledged">Pledged</option>
                <option value="invoiced">Invoiced</option>
                <option value="paid">Paid</option>
              </Select>
            </Field>
          </div>

          <Field
            label="Table assignment (optional)"
            htmlFor="eng-table"
            hint={`Tables 1–${snapshot.gala.tables} (${snapshot.gala.seatsPerTable} seats per table)`}
          >
            <Input
              id="eng-table"
              type="number"
              min={1}
              max={snapshot.gala.tables}
              value={tableNo}
              onChange={(e) => setTableNo(e.target.value)}
              placeholder="Leave blank to assign later"
            />
          </Field>

          {/* Live Rule 1: Below minimum block */}
          {liveFit && !liveFit.ok && (
            <div data-testid="engraver-shortfall">
              <Callout
                tone="bad"
                icon={<AlertTriangle className="size-4" />}
                title={`Below ${activeTier.tierName} minimum by ${formatMoney(liveFit.shortfall)}`}
              >
                Raise the pledge to at least {formatMoney(activeTier.minAmount)} or choose a lower tier.
              </Callout>
            </div>
          )}

          {/* Live Rule 1: Upgrade nudge within 10% of next tier */}
          {liveFit?.upgradeNudge && (
            <div data-testid="engraver-upgrade-nudge">
              <Callout
                tone="info"
                icon={<Sparkles className="size-4" />}
                title={`Upgrade nudge: ${formatMoney(liveFit.upgradeNudge.gap)} to ${liveFit.upgradeNudge.nextTierName}`}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const next = snapshot.tiers.find((t) => t.id === liveFit.upgradeNudge!.nextTierId);
                      if (next) {
                        setTierId(next.id);
                        setPledged(String(next.minAmount));
                      }
                    }}
                  >
                    Upgrade to {liveFit.upgradeNudge.nextTierName}
                  </Button>
                }
              >
                This pledge is within 10% of {liveFit.upgradeNudge.nextTierName}.
              </Callout>
            </div>
          )}

          {/* Live Rule 2: Exclusivity conflict block */}
          {liveConflict && (
            <div data-testid="engraver-exclusivity-block">
              <Callout
                tone="bad"
                icon={<AlertTriangle className="size-4" />}
                title={`Category exclusivity conflict (${category})`}
              >
                {liveConflict.org} already holds the exclusive {activeTier.tierName} {liveConflict.category}{' '}
                slot. Lapse the existing sponsor or pick a non-exclusive tier.
              </Callout>
            </div>
          )}

          {error && <InlineError error={error} />}

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              {!blocked && (
                <>
                  <CheckCircle2 className="size-3.5 text-ok-text" /> All tier, exclusivity &amp; seat checks pass
                </>
              )}
            </span>
            <Button
              type="submit"
              variant="primary"
              disabled={blocked || busy}
              busy={busy}
              icon={<PenTool className="size-4" />}
              data-testid="engraver-submit"
            >
              Engrave plaque
            </Button>
          </div>
        </form>
      </Card>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}
