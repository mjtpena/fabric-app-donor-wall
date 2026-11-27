import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Landmark, PenTool, Receipt, Sparkles } from 'lucide-react';

import {
  Badge,
  Button,
  Card,
  DataState,
  Dialog,
  EmptyState,
  ErrorPanel,
  Kbd,
  Legend,
  LensBar,
  StagePage,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  useHotkeys,
  useIsDesktop,
  ViewAsSwitch,
  ViewToggle,
  type LegendItem,
  type LensOption,
  type StageView,
  type TodayItem,
} from '@x10/shared/ui';

import { BrassWallSvg, type WallLens } from '../components/BrassWallSvg';
import { useGalaData } from '../components/useGalaData';
import { formatMoney } from '../domain/rules';

const LENSES: LensOption<WallLens>[] = [
  { value: 'payment', label: 'Payment', swatch: 'var(--accent-9)' },
  { value: 'benefits', label: 'Benefits', swatch: 'var(--ok-solid)' },
  { value: 'ageing', label: 'Ageing', swatch: 'var(--warn-solid)' },
  { value: 'category', label: 'Category', swatch: 'var(--info-solid)' },
  { value: 'owner', label: 'Owner', swatch: 'var(--gray-9)' },
];

const VIEW_ROLES = [
  { value: 'lead', label: 'Lead', role: 'All sponsors' },
  { value: 'owner', label: 'Owner', role: 'My sponsors' },
];

export function HomePage() {
  const isDesktop = useIsDesktop();
  const { state, snapshot, actor, reload } = useGalaData(5000);

  const [view, setView] = useState<StageView>('stage');
  const [lens, setLens] = useState<WallLens>('payment');
  const [viewRole, setViewRole] = useState<'lead' | 'owner'>(() =>
    actor.sub === 'demo-owner' ? 'owner' : 'lead',
  );
  const [focusedSponsorId, setFocusedSponsorId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useHotkeys({
    '?': () => setHelpOpen((o) => !o),
    Escape: () => {
      setFocusedSponsorId(null);
      setHelpOpen(false);
    },
  });

  const todayItems: TodayItem[] = useMemo(() => {
    if (!snapshot) return [];
    const items: TodayItem[] = [];

    // 1. Exclusivity conflicts
    if (snapshot.conflicts.length > 0) {
      const c = snapshot.conflicts[0];
      items.push({
        id: 'exclusivity-conflict',
        title: `${c.tierName} ${c.category} exclusivity conflict`,
        severity: 'bad',
        value: c.orgs.length,
        unit: 'overlap',
        lens: 'Category',
        meta: c.orgs.join(' vs '),
        onClick: () => {
          setLens('category');
          setFocusedSponsorId(c.sponsorIds[1] ?? c.sponsorIds[0]);
        },
      });
    }

    // 2. Worst overdue invoice (61-90 bucket -> AC5!)
    const overdueInvoices = snapshot.ageing
      .filter((a) => a.daysOverdue > 0)
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
    if (overdueInvoices.length > 0) {
      const worst = overdueInvoices[0];
      items.push({
        id: 'overdue-invoice',
        title: `${worst.sponsor.org} invoice ${worst.daysOverdue}d overdue`,
        severity: worst.daysOverdue >= 60 ? 'bad' : 'warn',
        value: `${worst.daysOverdue}d`,
        unit: worst.bucket,
        lens: 'Ageing',
        meta: `${overdueInvoices.length} past-due invoices total`,
        onClick: () => {
          setLens('ageing');
          setFocusedSponsorId(worst.sponsor.id);
        },
      });
    }

    // 3. Overdue / due-soon benefits
    const urgentBenefits = snapshot.overdueBenefits.length + snapshot.dueSoonBenefits.length;
    if (urgentBenefits > 0) {
      const firstBenefit = snapshot.overdueBenefits[0] ?? snapshot.dueSoonBenefits[0];
      items.push({
        id: 'urgent-benefits',
        title: `${snapshot.overdueBenefits.length} overdue, ${snapshot.dueSoonBenefits.length} due in 7d`,
        severity: snapshot.overdueBenefits.length > 0 ? 'warn' : 'info',
        value: urgentBenefits,
        unit: 'items',
        lens: 'Benefits',
        meta: 'Deliverables before programme print',
        onClick: () => {
          setLens('benefits');
          setFocusedSponsorId(firstBenefit?.sponsorId ?? null);
        },
      });
    }

    // 4. Dollars short of target
    items.push({
      id: 'target-gap',
      title:
        snapshot.financials.dollarsToTarget > 0
          ? `${formatMoney(snapshot.financials.dollarsToTarget)} short of gala target`
          : 'Gala sponsorship target reached',
      severity: snapshot.financials.dollarsToTarget > 0 ? 'info' : 'ok',
      value: `${Math.round(snapshot.financials.targetCoverageRatio * 100)}%`,
      unit: formatMoney(snapshot.financials.target),
      lens: 'Payment',
      meta: `Net raised: ${formatMoney(snapshot.financials.netRaised)}`,
      onClick: () => {
        setLens('payment');
        setFocusedSponsorId(null);
      },
    });

    return items;
  }, [snapshot]);

  const legendItems: LegendItem[] = [
    { label: 'Paid & polished', color: '#d4a94d', shape: 'square' },
    { label: 'Overdue patina', color: '#5e6b54', shape: 'square' },
    { label: 'Prospect outline', color: 'var(--line-strong)', shape: 'dash' },
    { label: 'Lapsed (unscrewed)', color: '#85552f', shape: 'diamond' },
  ];

  if (state.error) {
    return (
      <div className="p-6">
        <ErrorPanel error={state.error} onRetry={reload} />
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="p-6">
        <DataState
          state={state}
          isEmpty={(d) => d === null}
          empty={<EmptyState title="No gala configured">Seed or create a charity gala to start.</EmptyState>}
        >
          {() => <div />}
        </DataState>
      </div>
    );
  }

  const { gala, tiers, sponsors, financials, seats, ageing, benefits } = snapshot;
  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  const ageingMap = new Map(ageing.map((a) => [a.sponsor.id, a]));
  const focusedSponsor = sponsors.find((s) => s.id === focusedSponsorId) ?? null;

  const daysUntilGala = Math.max(
    0,
    Math.round((new Date(gala.galaDate).getTime() - Date.now()) / 86_400_000),
  );

  const listFallback = (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6" data-testid="donor-list-view">
      <StatStrip columns={4}>
        <Stat
          label="Committed"
          value={formatMoney(financials.totalCommitted)}
          hint={`${Math.round(financials.targetCoverageRatio * 100)}% of ${formatMoney(financials.target)} target`}
          tone="brand"
        />
        <Stat
          label="Net raised (paid)"
          value={formatMoney(financials.netRaised)}
          hint={`Paid ${formatMoney(financials.totalPaid)} − ${formatMoney(financials.cateringDeduction)} catering`}
          tone="ok"
        />
        <Stat
          label="Seats allocated"
          value={`${seats.totalUsed}/${seats.roomCapacity}`}
          hint={`${seats.sponsorSeats} sponsor + ${seats.ticketedSeats} ticketed`}
        />
        <Stat
          label="Overdue benefits"
          value={snapshot.overdueBenefits.length}
          hint={`${snapshot.conflicts.length} exclusivity conflict`}
          tone={snapshot.overdueBenefits.length > 0 || snapshot.conflicts.length > 0 ? 'bad' : 'ok'}
        />
      </StatStrip>

      <Card className="p-0 overflow-hidden">
        <TableWrap label="Sponsors, ageing and deliverables">
          <Table>
            <thead>
              <Tr>
                <Th>Sponsor</Th>
                <Th>Tier</Th>
                <Th>Category</Th>
                <Th numeric>Pledged</Th>
                <Th>Status</Th>
                <Th>Ageing</Th>
                <Th numeric>Benefits</Th>
              </Tr>
            </thead>
            <tbody>
              {sponsors.map((sp) => {
                const tier = tierMap.get(sp.tierId);
                const ag = ageingMap.get(sp.id);
                const spBen = benefits.filter((b) => b.sponsorId === sp.id);
                const done = spBen.filter((b) => b.doneAt).length;
                return (
                  <Tr key={sp.id} selected={focusedSponsorId === sp.id}>
                    <Td className="font-medium text-fg">{sp.org}</Td>
                    <Td>{tier?.tierName ?? '—'}</Td>
                    <Td muted>{sp.category}</Td>
                    <Td numeric>{formatMoney(sp.pledged)}</Td>
                    <Td>
                      <Badge
                        tone={
                          sp.status === 'paid'
                            ? 'ok'
                            : sp.status === 'lapsed'
                              ? 'bad'
                              : sp.status === 'invoiced' && (ag?.daysOverdue ?? 0) > 0
                                ? 'warn'
                                : 'neutral'
                        }
                      >
                        {sp.status}
                      </Badge>
                    </Td>
                    <Td muted className="font-mono text-xs">
                      {ag && ag.daysOverdue > 0 ? `${ag.daysOverdue}d (${ag.bucket})` : '—'}
                    </Td>
                    <Td numeric>
                      {done}/{spBen.length}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
    </div>
  );

  return (
    <>
      <StagePage
        label={`Brass donor wall for ${gala.galaName}`}
        view={view}
        title={gala.galaName}
        meta={`In ${daysUntilGala}d · ${formatMoney(financials.totalCommitted)} committed (${Math.round(
          financials.targetCoverageRatio * 100,
        )}%) · Net raised ${formatMoney(financials.netRaised)}`}
        breadcrumb={[
          { label: 'Donor Wall', onClick: () => setFocusedSponsorId(null) },
          { label: focusedSponsor ? focusedSponsor.org : gala.galaName },
        ]}
        topRight={
          <div className="flex items-center gap-2">
            <ViewToggle
              value={view}
              onChange={setView}
              stageLabel="Wall"
              stageIcon={<Landmark />}
              glass={view === 'stage'}
            />
            <Button
              size="sm"
              variant="ghost"
              aria-label="Keyboard shortcuts"
              icon={<HelpCircle className="size-4" />}
              onClick={() => setHelpOpen(true)}
            />
          </div>
        }
        lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} showLabel={false} />}
        legend={<Legend title="Key" items={legendItems} collapsible defaultOpen={isDesktop} />}
        bottomRight={
          <ViewAsSwitch
            options={VIEW_ROLES}
            value={viewRole}
            onChange={(v) => setViewRole(v as 'lead' | 'owner')}
          />
        }
        side={
          <div className="space-y-3">
            <TodayPanel
              bare
              title="Today"
              date={`Gala in ${daysUntilGala}d`}
              items={todayItems}
            />
            {focusedSponsor && (
              <div className="rounded-xl border border-line bg-surface-2 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-fg">{focusedSponsor.org}</span>
                  <Badge tone={focusedSponsor.status === 'paid' ? 'ok' : focusedSponsor.status === 'lapsed' ? 'bad' : 'warn'}>
                    {focusedSponsor.status}
                  </Badge>
                </div>
                <p className="mt-1 font-mono text-muted">
                  {tierMap.get(focusedSponsor.tierId)?.tierName} · {focusedSponsor.category} ·{' '}
                  {formatMoney(focusedSponsor.pledged)}
                </p>
                <p className="mt-0.5 text-muted">
                  Owner: {focusedSponsor.ownerName}
                  {focusedSponsor.tableNo ? ` · Table ${focusedSponsor.tableNo}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Link to="/polish" className="inline-flex items-center gap-1 font-medium text-accent-11 hover:underline">
                    <Sparkles className="size-3.5" /> Polish
                  </Link>
                  <Link to="/receipts" className="inline-flex items-center gap-1 font-medium text-accent-11 hover:underline">
                    <Receipt className="size-3.5" /> Receipt
                  </Link>
                  <Link to="/engraver" className="inline-flex items-center gap-1 font-medium text-accent-11 hover:underline">
                    <PenTool className="size-3.5" /> Engraver
                  </Link>
                </div>
              </div>
            )}
          </div>
        }
        sideCount={todayItems.length}
        stage={
          <div className="flex h-full w-full items-center justify-center md:w-[calc(100%-var(--side-w,0px))] md:mr-[var(--side-w,0px)] md:pt-12 md:pb-12">
            <BrassWallSvg
              snapshot={snapshot}
              lens={lens}
              viewRole={viewRole}
              ownerSub={actor.sub}
              focusedSponsorId={focusedSponsorId}
              onSelectSponsor={setFocusedSponsorId}
            />
          </div>
        }
        list={listFallback}
      />

      <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts">
        <div className="space-y-2 text-sm text-muted">
          <div className="flex items-center justify-between">
            <span>Switch wall lens</span>
            <span className="flex gap-1">
              <Kbd>1</Kbd>–<Kbd>5</Kbd>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Toggle Wall / List view</span>
            <Kbd>L</Kbd>
          </div>
          <div className="flex items-center justify-between">
            <span>Switch View as (Lead / Owner)</span>
            <Kbd>V</Kbd>
          </div>
          <div className="flex items-center justify-between">
            <span>Clear selection</span>
            <Kbd>Esc</Kbd>
          </div>
        </div>
      </Dialog>
    </>
  );
}
