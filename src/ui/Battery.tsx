// How tired an exercise's muscles were before its first set, as a battery:
// full, half or low. WHY a picture: every word tried for the middle state
// needed explaining, while a battery's order is known to everybody.

import { BUCKET_LABELS, type Bucket } from '../core/types';

/** Width of the charge inside the 18-wide case. */
const CHARGE: Record<Bucket, number> = { fresh: 18, pre: 9, fatigued: 4 };

export function Battery(props: { bucket: Bucket }) {
  const { bucket } = props;
  return (
    <svg class={`battery ${bucket}`} width="27" height="14" viewBox="0 0 27 14" role="img" aria-label={BUCKET_LABELS[bucket]}>
      <title>{BUCKET_LABELS[bucket]}</title>
      <rect x="0.75" y="0.75" width="22.5" height="12.5" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.6" />
      <path d="M25 4.8v4.4a2.4 2.4 0 0 0 0-4.4z" fill="currentColor" opacity="0.6" />
      <rect x="3" y="3" width={CHARGE[bucket]} height="8" rx="1.5" fill="currentColor" />
    </svg>
  );
}
