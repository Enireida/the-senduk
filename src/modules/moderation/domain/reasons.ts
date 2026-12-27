export const reasons = ['counterfeit', 'prohibited', 'wrong_info', 'stolen_photos', 'offensive', 'other'] as const;
export type Reason = (typeof reasons)[number];
export const isReason = (v: unknown): v is Reason => reasons.includes(v as Reason);
