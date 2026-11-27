/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  {
    sub: 'demo-lead',
    name: 'Clara Sterling',
    email: 'clara@hearthgala.example',
    isAdmin: true,
    role: 'Sponsorship Lead',
  },
  {
    sub: 'demo-owner',
    name: 'Devon Hart',
    email: 'devon@hearthgala.example',
    isAdmin: false,
    role: 'Relationship Owner',
  },
  {
    sub: 'demo-treasurer',
    name: 'Nadia Okafor',
    email: 'nadia@hearthgala.example',
    isAdmin: false,
    role: 'Treasurer',
  },
  {
    sub: 'demo-viewer',
    name: 'Samir Patel',
    email: 'samir@hearthgala.example',
    isAdmin: false,
    role: 'Viewer',
  },
];

export const config: AppConfig<Schema> = {
  appId: 'donor-wall',
  title: 'Donor Wall',
  tagline: 'Charity gala sponsorships, exclusivity & obligations',
  accent: 'bronze',
  logoPaths: [
    'M3 5h18v14H3z',
    'M6 8h.01',
    'M18 8h.01',
    'M6 16h.01',
    'M18 16h.01',
    'M8 12h8',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Donor Wall', end: true },
    { to: '/engraver', label: 'Engraver' },
    { to: '/polish', label: 'Polish' },
    { to: '/tables', label: 'Table Plan' },
    { to: '/receipts', label: 'Receipt Book' },
    { to: '/ageing', label: 'Ageing' },
    { to: '/about', label: 'About' },
  ],
};
