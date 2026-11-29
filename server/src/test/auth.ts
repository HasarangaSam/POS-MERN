import { signAccessToken } from '../lib/tokens';
import type { Role } from '../modules/users/users.model';

/** `Authorization` header value for a synthetic user of the given role. */
export function bearer(role: Role): string {
  const sub = role === 'admin' ? '64b000000000000000000a01' : '64b000000000000000000c01';
  return `Bearer ${signAccessToken({ sub, role })}`;
}
