import { browserRequestId } from '../server/admin/request-id.js';
export { browserRequestId };

export type PendingInquiry = { serialized: string; key: string };

// The session may expire between a lost response and a retry. Only buyer edits
// should start a new request. The pending fingerprint stays in component memory.
export function pendingInquiry(
  previous: PendingInquiry | null,
  { analyticsSession: _session, ...details }: Record<string, unknown>,
): PendingInquiry {
  const serialized = JSON.stringify(details);
  return previous?.serialized === serialized
    ? previous
    : { serialized, key: browserRequestId() };
}
