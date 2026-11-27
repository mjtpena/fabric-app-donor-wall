import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type BenefitKind =
  | 'seats'
  | 'programme-logo'
  | 'screen-logo'
  | 'speech'
  | 'table-sign'
  | 'social-post'
  | 'mc-mention';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'galaId', 'sponsorId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Benefit {
  @uuid() id!: string;
  @uuid() sponsorId!: string;
  @uuid() galaId!: string;
  @text({ max: 64 }) ownerSub!: string;
  @set('seats', 'programme-logo', 'screen-logo', 'speech', 'table-sign', 'social-post', 'mc-mention')
  kind!: BenefitKind;
  @date() dueAt!: Date;
  @date({ optional: true }) doneAt?: Date;
  @text({ max: 200, optional: true }) evidence?: string;
}
