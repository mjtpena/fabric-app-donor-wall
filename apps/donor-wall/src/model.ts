import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type LogoSlot = 'none' | 'programme' | 'screen' | 'banner' | 'stage';
export type SponsorStatus = 'prospect' | 'pledged' | 'invoiced' | 'paid' | 'lapsed';
export type BenefitKind =
  | 'seats'
  | 'programme-logo'
  | 'screen-logo'
  | 'speech'
  | 'table-sign'
  | 'social-post'
  | 'mc-mention';

export const limits = {
  galaName: { min: 3, max: 80 },
  tierName: { min: 3, max: 40 },
  org: { min: 3, max: 80 },
  category: { max: 40 },
  evidence: { max: 200 },
} as const;

export interface Gala {
  id: string;
  galaName: string;
  galaDate: string;
  tables: number;
  seatsPerTable: number;
  ticketPrice: number;
  costPerHead: number;
  target: number;
  leadSub: string;
}

export interface Tier {
  id: string;
  galaId: string;
  leadSub: string;
  tierName: string;
  minAmount: number;
  seats: number;
  maxSponsors: number;
  exclusiveCategory: boolean;
  logoSlot: LogoSlot;
  speakingSlot: boolean;
}

export interface Sponsor {
  id: string;
  galaId: string;
  org: string;
  category: string;
  tierId: string;
  pledged: number;
  status: SponsorStatus;
  invoicedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
  tableNo: number | null;
  ownerSub: string;
  ownerName: string;
}

export interface Benefit {
  id: string;
  sponsorId: string;
  galaId: string;
  ownerSub: string;
  kind: BenefitKind;
  dueAt: string;
  doneAt: string | null;
  evidence: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Gala: Gala;
  Tier: Tier;
  Sponsor: Sponsor;
  Benefit: Benefit;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Gala: {
    name: 'Gala',
    fields: {
      id: 'uuid',
      galaName: 'text',
      galaDate: 'date',
      tables: 'int',
      seatsPerTable: 'int',
      ticketPrice: 'decimal',
      costPerHead: 'decimal',
      target: 'decimal',
      leadSub: 'text',
    },
  },
  Tier: {
    name: 'Tier',
    fields: {
      id: 'uuid',
      galaId: 'uuid',
      leadSub: 'text',
      tierName: 'text',
      minAmount: 'decimal',
      seats: 'int',
      maxSponsors: 'int',
      exclusiveCategory: 'bool',
      logoSlot: 'set',
      speakingSlot: 'bool',
    },
  },
  Sponsor: {
    name: 'Sponsor',
    fields: {
      id: 'uuid',
      galaId: 'uuid',
      org: 'text',
      category: 'text',
      tierId: 'uuid',
      pledged: 'decimal',
      status: 'set',
      invoicedAt: 'date',
      dueAt: 'date',
      paidAt: 'date',
      tableNo: 'int',
      ownerSub: 'text',
      ownerName: 'text',
    },
  },
  Benefit: {
    name: 'Benefit',
    fields: {
      id: 'uuid',
      sponsorId: 'uuid',
      galaId: 'uuid',
      ownerSub: 'text',
      kind: 'set',
      dueAt: 'date',
      doneAt: 'date',
      evidence: 'text',
    },
  },
};
