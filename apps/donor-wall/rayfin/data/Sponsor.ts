import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type SponsorStatus = 'prospect' | 'pledged' | 'invoiced' | 'paid' | 'lapsed';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'galaId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Sponsor {
  @uuid() id!: string;
  @uuid() galaId!: string;
  @text({ min: 3, max: 80 }) org!: string;
  @text({ max: 40 }) category!: string;
  @uuid() tierId!: string;
  @decimal() pledged!: number;
  @set('prospect', 'pledged', 'invoiced', 'paid', 'lapsed') status!: SponsorStatus;
  @date({ optional: true }) invoicedAt?: Date;
  @date({ optional: true }) dueAt?: Date;
  @date({ optional: true }) paidAt?: Date;
  @int({ optional: true }) tableNo?: number;
  @text({ max: 64 }) ownerSub!: string;
  @text({ max: 100 }) ownerName!: string;
}
