import { AppMarker } from './AppMarker.js';
import { Benefit } from './Benefit.js';
import { Gala } from './Gala.js';
import { Person } from './Person.js';
import { Sponsor } from './Sponsor.js';
import { Tier } from './Tier.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Gala: Gala;
  Tier: Tier;
  Sponsor: Sponsor;
  Benefit: Benefit;
};

export const schema = [Person, AppMarker, Gala, Tier, Sponsor, Benefit];
