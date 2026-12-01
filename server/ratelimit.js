import { query } from './db.js';
import { HttpError } from './http.js';

/**
 * Brute-force protection for the login, stored in Postgres so it works across all
 * serverless instances.
 *   - Per IP: after 5 wrong passwords in 15 minutes, that IP is blocked for the rest of the window.
 *   - Everyone: after 60 wrong passwords in 15 minutes from all IPs combined (a distributed attack),
 *     logins pause for the window.
 * The attempt is recorded BEFORE the password is checked, so firing many requests in
 * parallel cannot slip past the limit.
 */
export const PER_IP_LIMIT = 5;
export const GLOBAL_LIMIT = 60;
const WINDOW = "interval '15 minutes'";

export async function recordAttemptOrBlock(ip) {
  await query(`insert into login_attempts (ip) values ($1)`, [ip]);
  const [{ mine, total }] = await query(
    `select count(*) filter (where ip = $1)::int as mine, count(*)::int as total
       from login_attempts where at > now() - ${WINDOW}`,
    [ip],
  );
  if (mine > PER_IP_LIMIT || total > GLOBAL_LIMIT) {
    throw new HttpError(429, 'Too many wrong attempts. Please wait 15 minutes and try again.');
  }
}

/** Successful login: forget this IP's failures; also prune old rows. */
export async function clearAttempts(ip) {
  await query(`delete from login_attempts where ip = $1 or at < now() - interval '1 day'`, [ip]);
}
