/** Upgrade nudge window: within 10% below the next higher tier's minimum. */
export const UPGRADE_NUDGE_RATIO = 0.1;

/** Days past due at which an unpaid invoiced sponsor may be marked lapsed. */
export const LAPSE_OVERDUE_DAYS = 90;

/** Days ahead for the Today panel "benefits due soon" alert. */
export const BENEFIT_DUE_SOON_DAYS = 7;

/** Default ticketed (non-sponsor) seats already sold for the gala. */
export const DEFAULT_TICKETED_SEATS = 24;

export const AGEING_BUCKETS = ['current', '0-30', '31-60', '61-90', '90+'] as const;
export type AgeingBucket = (typeof AGEING_BUCKETS)[number];
