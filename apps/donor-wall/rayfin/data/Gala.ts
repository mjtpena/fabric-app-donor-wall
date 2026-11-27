import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.leadSub),
  exclude: ['leadSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
export class Gala {
  @uuid() id!: string;
  @text({ min: 3, max: 80 }) galaName!: string;
  @date() galaDate!: Date;
  @int() tables!: number;
  @int() seatsPerTable!: number;
  @decimal() ticketPrice!: number;
  @decimal() costPerHead!: number;
  @decimal() target!: number;
  @text({ max: 64 }) leadSub!: string;
}
