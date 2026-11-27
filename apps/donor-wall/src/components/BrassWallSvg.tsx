import { useMemo } from 'react';

import { useReducedMotion } from '@x10/shared/ui';

import { formatMoney, type AgeingInfo } from '../domain/rules';
import type { GalaSnapshot } from '../domain/store';
import type { Benefit, Sponsor, Tier } from '../model';

export type WallLens = 'payment' | 'benefits' | 'ageing' | 'category' | 'owner';

interface PlaqueSlot {
  sponsor: Sponsor;
  tier: Tier;
  ageing: AgeingInfo;
  benefits: Benefit[];
  doneCount: number;
  overdueCount: number;
  hasConflict: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

const WALL_W = 860;
const WALL_H = 620;

export function BrassWallSvg({
  snapshot,
  lens,
  viewRole,
  ownerSub,
  focusedSponsorId,
  onSelectSponsor,
}: {
  snapshot: GalaSnapshot;
  lens: WallLens;
  viewRole: 'lead' | 'owner';
  ownerSub: string;
  focusedSponsorId: string | null;
  onSelectSponsor: (id: string | null) => void;
}) {
  const reducedMotion = useReducedMotion();

  const { slots, tierHeaders, targetRowY } = useMemo(() => {
    const conflictIds = new Set(snapshot.conflicts.flatMap((c) => c.sponsorIds));
    const ageingMap = new Map(snapshot.ageing.map((a) => [a.sponsor.id, a]));
    const nowMs = Date.now();

    const byTier = snapshot.tiers.map((tier) => ({
      tier,
      sponsors: snapshot.sponsors.filter((s) => s.tierId === tier.id),
    }));

    const outSlots: PlaqueSlot[] = [];
    const headers: Array<{ tier: Tier; y: number; count: number }> = [];

    let cursorY = 42;
    const padX = 44;
    const innerW = WALL_W - padX * 2;

    for (let tIdx = 0; tIdx < byTier.length; tIdx++) {
      const { tier, sponsors } = byTier[tIdx];
      headers.push({ tier, y: cursorY, count: sponsors.length });
      cursorY += 16;

      // Platinum = wide plaques (2 cols), Gold = medium (3 cols), Bronze = compact (4 cols)
      const cols = tIdx === 0 ? 2 : tIdx === 1 ? 3 : 4;
      const plaqueH = tIdx === 0 ? 78 : tIdx === 1 ? 66 : 58;
      const gapX = 16;
      const gapY = 12;
      const plaqueW = (innerW - gapX * (cols - 1)) / cols;

      sponsors.forEach((sp, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = padX + col * (plaqueW + gapX);
        const y = cursorY + row * (plaqueH + gapY);
        const spBenefits = snapshot.benefits.filter((b) => b.sponsorId === sp.id);
        const doneCount = spBenefits.filter((b) => b.doneAt != null).length;
        const overdueCount = spBenefits.filter(
          (b) => !b.doneAt && new Date(b.dueAt).getTime() < nowMs,
        ).length;

        outSlots.push({
          sponsor: sp,
          tier,
          ageing: ageingMap.get(sp.id) ?? {
            sponsor: sp,
            daysOverdue: 0,
            bucket: 'current',
            canLapse: false,
            patina: 0,
          },
          benefits: spBenefits,
          doneCount,
          overdueCount,
          hasConflict: conflictIds.has(sp.id),
          x,
          y,
          w: plaqueW,
          h: plaqueH,
        });
      });

      const rows = Math.max(1, Math.ceil(sponsors.length / cols));
      cursorY += rows * (plaqueH + gapY) + 16;
    }

    return { slots: outSlots, tierHeaders: headers, targetRowY: cursorY + 6 };
  }, [snapshot]);

  const { financials } = snapshot;

  return (
    <svg
      data-testid="donor-wall-svg"
      viewBox={`0 0 ${WALL_W} ${WALL_H}`}
      role="img"
      aria-label={`Brass donor wall for ${snapshot.gala.galaName}, ${snapshot.sponsors.length} sponsors`}
      className="h-full w-full select-none"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        {/* Brushed metal gradients per tier */}
        <linearGradient id="metal-platinum" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#efeae0" />
          <stop offset="45%" stopColor="#d8cfc0" />
          <stop offset="100%" stopColor="#b8ad9b" />
        </linearGradient>
        <linearGradient id="metal-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f0d592" />
          <stop offset="50%" stopColor="#d4a94d" />
          <stop offset="100%" stopColor="#a87c28" />
        </linearGradient>
        <linearGradient id="metal-bronze" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d7a87c" />
          <stop offset="50%" stopColor="#b37b4c" />
          <stop offset="100%" stopColor="#85552f" />
        </linearGradient>
        {/* Oxidised green-brown patina for overdue invoices */}
        <linearGradient id="metal-patina" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7a8468" />
          <stop offset="50%" stopColor="#5e6b54" />
          <stop offset="100%" stopColor="#4c4a34" />
        </linearGradient>
        {/* Specular highlight sheen for paid & fully delivered plaques */}
        <linearGradient id="sheen-sweep" x1="0%" y1="0%" x2="100%" y2="30%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Stone wall subtle ashlar pattern */}
        <pattern id="stone-masonry" width="120" height="60" patternUnits="userSpaceOnUse">
          <rect width="120" height="60" fill="none" stroke="var(--line)" strokeOpacity="0.45" strokeWidth="1" />
          <line x1="60" y1="0" x2="60" y2="30" stroke="var(--line)" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="0" y1="30" x2="120" y2="30" stroke="var(--line)" strokeOpacity="0.45" strokeWidth="1" />
        </pattern>

        {/* Plaque bevel & drop shadow */}
        <filter id="plaque-shadow" x="-8%" y="-12%" width="116%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#18120c" floodOpacity="0.22" />
        </filter>
      </defs>

      {/* Polished stone wall slab */}
      <rect
        x={18}
        y={14}
        width={WALL_W - 36}
        height={WALL_H - 28}
        rx={12}
        fill="var(--surface)"
        stroke="var(--line-strong)"
        strokeWidth={1.5}
      />
      <rect
        x={18}
        y={14}
        width={WALL_W - 36}
        height={WALL_H - 28}
        rx={12}
        fill="url(#stone-masonry)"
      />

      {/* Tier engraved stone headers */}
      {tierHeaders.map(({ tier, y, count }) => (
        <g key={tier.id}>
          <text
            x={44}
            y={y}
            fill="var(--muted)"
            fontSize={10.5}
            fontWeight={600}
            letterSpacing="0.12em"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {tier.tierName.toUpperCase()} · {formatMoney(tier.minAmount)}+ · {tier.seats} SEATS
            {tier.exclusiveCategory ? ' · EXCLUSIVE CATEGORY' : ''}
          </text>
          <text
            x={WALL_W - 44}
            y={y}
            textAnchor="end"
            fill="var(--muted)"
            fontSize={10}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {count}/{tier.maxSponsors}
          </text>
          <line x1={44} y1={y + 6} x2={WALL_W - 44} y2={y + 6} stroke="var(--line)" strokeWidth={1} />
        </g>
      ))}

      {/* Engraved brass plaques */}
      {slots.map((slot) => {
        const { sponsor, tier, ageing, benefits, doneCount, overdueCount, hasConflict, x, y, w, h } = slot;
        const isFocused = focusedSponsorId === sponsor.id;
        const isProspect = sponsor.status === 'prospect';
        const isLapsed = sponsor.status === 'lapsed';
        const isPaidDelivered =
          sponsor.status === 'paid' && benefits.length > 0 && doneCount === benefits.length;
        const hasPatina = ageing.daysOverdue > 0 && sponsor.status === 'invoiced';

        // View-as Owner dims plaques owned by other relationship owners
        const dimmedByOwner = viewRole === 'owner' && sponsor.ownerSub !== ownerSub;
        const dimmedByLens =
          (lens === 'ageing' && !hasPatina && !isLapsed) ||
          (lens === 'benefits' && overdueCount === 0 && doneCount === benefits.length);

        const opacity = dimmedByOwner ? 0.28 : dimmedByLens ? 0.45 : 1;

        const tierFill =
          tier.tierName === 'Platinum'
            ? 'url(#metal-platinum)'
            : tier.tierName === 'Gold'
              ? 'url(#metal-gold)'
              : 'url(#metal-bronze)';

        // Lapsed plaques dangle unscrewed from the top-left screw
        const transform = isLapsed ? `rotate(-6 ${x + 10} ${y + 10})` : undefined;

        const subLine =
          lens === 'category'
            ? `${sponsor.category}${hasConflict ? ' · CONFLICT' : ''}`
            : lens === 'owner'
              ? `${sponsor.ownerName} · ${formatMoney(sponsor.pledged)}`
              : lens === 'ageing' && ageing.daysOverdue > 0
                ? `${ageing.daysOverdue}d overdue (${ageing.bucket})`
                : lens === 'benefits'
                  ? `${doneCount}/${benefits.length} delivered${overdueCount > 0 ? ` · ${overdueCount} late` : ''}`
                  : isProspect
                    ? `Prospect · ${formatMoney(sponsor.pledged)}`
                    : isLapsed
                      ? 'Lapsed · unscrewed'
                      : hasPatina
                        ? `Invoiced · ${ageing.daysOverdue}d overdue`
                        : `${sponsor.status.toUpperCase()} · ${formatMoney(sponsor.pledged)}`;

        return (
          <g
            key={sponsor.id}
            transform={transform}
            opacity={opacity}
            data-testid={`plaque-${sponsor.id}`}
            data-org={sponsor.org}
            data-patina={hasPatina ? 'true' : 'false'}
            data-ageing-bucket={ageing.bucket}
            role="button"
            tabIndex={0}
            aria-label={`${sponsor.org}, ${tier.tierName}, ${subLine}`}
            className="cursor-pointer outline-none"
            onClick={() => onSelectSponsor(isFocused ? null : sponsor.id)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                onSelectSponsor(isFocused ? null : sponsor.id);
              }
            }}
          >
            {isProspect ? (
              /* Blank engraved outline for prospects */
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={5}
                fill="none"
                stroke={isFocused ? 'var(--accent-9)' : 'var(--line-strong)'}
                strokeWidth={isFocused ? 2 : 1.5}
                strokeDasharray="6 4"
              />
            ) : (
              /* Solid brushed brass/gold/platinum plaque with inner bevel */
              <g filter="url(#plaque-shadow)">
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={5}
                  fill={tierFill}
                  stroke={
                    isFocused
                      ? 'var(--accent-9)'
                      : hasConflict
                        ? 'var(--bad-solid)'
                        : 'rgba(55, 38, 18, 0.45)'
                  }
                  strokeWidth={isFocused || hasConflict ? 2.4 : 1.2}
                />

                {/* Green-brown oxidised patina overlay proportional to days overdue */}
                {hasPatina && (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={5}
                    fill="url(#metal-patina)"
                    fillOpacity={Math.max(0.32, Math.min(0.88, ageing.patina))}
                  />
                )}

                {/* Inner bevel hairline */}
                <rect
                  x={x + 3}
                  y={y + 3}
                  width={w - 6}
                  height={h - 6}
                  rx={3}
                  fill="none"
                  stroke="rgba(255, 250, 238, 0.45)"
                  strokeWidth={1}
                />

                {/* Highlight sheen on paid & fully delivered plaques */}
                {isPaidDelivered && (
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={5}
                    fill="url(#sheen-sweep)"
                    style={
                      reducedMotion
                        ? undefined
                        : {
                            animation: 'pulse 4.5s ease-in-out infinite',
                          }
                    }
                  />
                )}

                {/* Corner brass mounting screws (top-right missing when lapsed/unscrewed) */}
                <circle cx={x + 10} cy={y + 10} r={2.3} fill="#3f2e18" fillOpacity={0.65} />
                {!isLapsed && <circle cx={x + w - 10} cy={y + 10} r={2.3} fill="#3f2e18" fillOpacity={0.65} />}
                <circle cx={x + 10} cy={y + h - 10} r={2.3} fill="#3f2e18" fillOpacity={0.65} />
                {!isLapsed && (
                  <circle cx={x + w - 10} cy={y + h - 10} r={2.3} fill="#3f2e18" fillOpacity={0.65} />
                )}
              </g>
            )}

            {/* Engraved org name */}
            <text
              x={x + w / 2}
              y={y + (h > 70 ? 31 : 25)}
              textAnchor="middle"
              fill={isProspect ? 'var(--muted)' : hasPatina ? '#f4f2ea' : '#24180c'}
              fontSize={h > 75 ? 14.5 : h > 65 ? 12.5 : 11.2}
              fontWeight={700}
              fontFamily="'Instrument Serif', Georgia, serif"
              letterSpacing="0.02em"
            >
              {sponsor.org.length > 22 && w < 200 ? `${sponsor.org.slice(0, 20)}…` : sponsor.org}
            </text>

            {/* Sub-line engraving */}
            <text
              x={x + w / 2}
              y={y + (h > 70 ? 48 : 40)}
              textAnchor="middle"
              fill={
                isProspect
                  ? 'var(--faint)'
                  : hasPatina
                    ? '#e2e6d5'
                    : hasConflict
                      ? '#7f1d1d'
                      : '#422d15'
              }
              fontSize={9.5}
              fontWeight={600}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {subLine}
            </text>

            {/* Thin line of benefit ticks at foot of plaque */}
            {benefits.length > 0 && (
              <g>
                {benefits.map((b, idx) => {
                  const tickW = Math.min(18, (w - 44) / Math.max(1, benefits.length) - 4);
                  const totalTickW = benefits.length * (tickW + 4) - 4;
                  const tx = x + (w - totalTickW) / 2 + idx * (tickW + 4);
                  const ty = y + h - 13;
                  const isDone = Boolean(b.doneAt);
                  const isLate = !isDone && new Date(b.dueAt).getTime() < Date.now();
                  return (
                    <rect
                      key={b.id}
                      x={tx}
                      y={ty}
                      width={tickW}
                      height={4}
                      rx={1.5}
                      fill={
                        isDone
                          ? hasPatina
                            ? '#d9e3c6'
                            : '#2f200e'
                          : isLate
                            ? '#b91c1c'
                            : 'rgba(60, 42, 20, 0.25)'
                      }
                    />
                  );
                })}
              </g>
            )}
          </g>
        );
      })}

      {/* Target gap row: blank plaque blanks at the foot of the wall */}
      <g data-testid="target-gap-row">
        <line x1={44} y1={targetRowY - 8} x2={WALL_W - 44} y2={targetRowY - 8} stroke="var(--line)" strokeWidth={1} />
        {[0, 1, 2].map((i) => {
          const bw = (WALL_W - 88 - 32) / 3;
          const bx = 44 + i * (bw + 16);
          return (
            <rect
              key={i}
              x={bx}
              y={targetRowY}
              width={bw}
              height={36}
              rx={5}
              fill="none"
              stroke="var(--line-strong)"
              strokeDasharray="5 4"
              strokeWidth={1.2}
            />
          );
        })}
        <text
          x={WALL_W / 2}
          y={targetRowY + 22}
          textAnchor="middle"
          fill="var(--muted)"
          fontSize={11}
          fontWeight={600}
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {financials.dollarsToTarget > 0
            ? `${formatMoney(financials.dollarsToTarget)} TO ${formatMoney(financials.target)} TARGET · ${Math.round(
                financials.targetCoverageRatio * 100,
              )}% COVERED`
            : `TARGET ${formatMoney(financials.target)} REACHED · ${Math.round(
                financials.targetCoverageRatio * 100,
              )}% COVERED`}
        </text>
      </g>
    </svg>
  );
}
