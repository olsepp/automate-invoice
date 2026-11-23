/**
 * Single-user login. The credentials and the signing secret come from env vars (see src/env.ts);
 * this module takes them as arguments, so it has no env dependency and is easy to test.
 *
 * A session is a stateless cookie `<expiresAt>.<signature>`, where the signature is an HMAC over
 * the username, the password and the expiry. Changing the password or the secret logs every
 * session out.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'session';

/** How long a login lasts. */
export const SESSION_MAX_AGE_S = 7 * 24 * 60 * 60;

export interface AuthConfig {
	username: string;
	password: string;
	secret: string;
}

const hmac = (secret: string, data: string) =>
	createHmac('sha256', secret).update(data, 'utf8').digest();

/** Compares two strings in constant time (via their HMACs, so lengths may differ). */
function safeEqual(a: string, b: string, secret: string): boolean {
	return timingSafeEqual(hmac(secret, a), hmac(secret, b));
}

/** Whether the submitted username and password are the configured ones. */
export function checkCredentials(config: AuthConfig, username: string, password: string): boolean {
	// Both are compared every time, so the response time doesn't reveal which one was wrong.
	const userOk = safeEqual(username.trim(), config.username, config.secret);
	const passwordOk = safeEqual(password, config.password, config.secret);
	return userOk && passwordOk;
}

function signature(config: AuthConfig, expiresAt: number): string {
	return hmac(config.secret, `${config.username}\n${config.password}\n${expiresAt}`).toString(
		'base64url'
	);
}

/** A new session cookie value. */
export function createSession(config: AuthConfig, now = Date.now()): string {
	const expiresAt = now + SESSION_MAX_AGE_S * 1000;
	return `${expiresAt}.${signature(config, expiresAt)}`;
}

/** Whether a session cookie value is genuine and not expired. */
export function verifySession(
	config: AuthConfig,
	value: string | undefined,
	now = Date.now()
): boolean {
	if (!value) return false;
	const [expires, sig, ...rest] = value.split('.');
	if (rest.length > 0 || !expires || !sig || !/^\d+$/.test(expires)) return false;

	const expiresAt = Number(expires);
	if (expiresAt <= now) return false;

	const expected = Buffer.from(signature(config, expiresAt));
	const actual = Buffer.from(sig);
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Where to go after logging in: the requested path if it is a path on this site, else the
 * front page. Rejects absolute and protocol-relative URLs, so the link can't send you elsewhere.
 */
export function safeRedirect(target: string | null): string {
	if (!target || !target.startsWith('/') || target.startsWith('//') || target.includes('\\')) {
		return '/';
	}
	return target;
}

// ---------------------------------------------------------------------------------------------
// Failed-login throttle

/** Failed logins allowed per address within the window, before further tries are refused. */
export const MAX_FAILURES = 10;
export const FAILURE_WINDOW_MS = 15 * 60_000;

/**
 * Counts failed logins per client address, in memory. This slows down password guessing on a
 * single server; it is not shared between server instances and resets on restart, so a long,
 * random password is still the real protection.
 */
export class LoginThrottle {
	#failures = new Map<string, { count: number; since: number }>();

	/** Whether this address has used up its tries for now. */
	isBlocked(address: string, now = Date.now()): boolean {
		const entry = this.#failures.get(address);
		if (!entry) return false;
		if (now - entry.since >= FAILURE_WINDOW_MS) {
			this.#failures.delete(address);
			return false;
		}
		return entry.count >= MAX_FAILURES;
	}

	recordFailure(address: string, now = Date.now()) {
		const entry = this.#failures.get(address);
		if (!entry || now - entry.since >= FAILURE_WINDOW_MS) {
			this.#failures.set(address, { count: 1, since: now });
		} else {
			entry.count++;
		}
	}

	recordSuccess(address: string) {
		this.#failures.delete(address);
	}
}
