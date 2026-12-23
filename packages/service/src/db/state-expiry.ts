/**
 * SQL conditions for state expiry, shared by the client's reads, the inspection routes and the cleanup. `expires_at` holds an ISO time while SQLite's `datetime('now')` writes a space for the `T`, so comparing them as text is wrong; `datetime(expires_at)` reads both forms. Pure.
 *
 * @module db/state-expiry
 */

/** True for a `state` row whose time to live has passed. */
export const EXPIRED_STATE =
  "(expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now'))";

/** True for a `state` row that can still be read. */
export const LIVE_STATE = `NOT ${EXPIRED_STATE}`;
