import { boolean, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type LogoSlot = 'none' | 'programme' | 'screen' | 'banner' | 'stage';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.leadSub),
  exclude: ['leadSub', 'galaId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
export class Tier {
  @uuid() id!: string;
  @uuid() galaId!: string;
  @text({ max: 64 }) leadSub!: string;
  @text({ min: 3, max: 40 }) tierName!: string;
  @decimal() minAmount!: number;
  @int() seats!: number;
  @int() maxSponsors!: number;
  @boolean() exclusiveCategory!: boolean;
  @set('none', 'programme', 'screen', 'banner', 'stage') logoSlot!: LogoSlot;
  @boolean() speakingSlot!: boolean;
}
