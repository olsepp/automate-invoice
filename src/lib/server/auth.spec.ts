import { describe, expect, it } from 'vitest';
import {
	checkCredentials,
	createSession,
	FAILURE_WINDOW_MS,
	LoginThrottle,
	MAX_FAILURES,
	safeRedirect,
	SESSION_MAX_AGE_S,
	verifySession,
	type AuthConfig
} from './auth.ts';

const config: AuthConfig = {
	username: 'raamatupidaja@example.com',
	password: 'correct horse battery staple',
	secret: 'x'.repeat(32)
};

const NOW = Date.UTC(2026, 10, 23, 12);

describe('checkCredentials', () => {
	it('accepts the configured username and password', () => {
		expect(checkCredentials(config, config.username, config.password)).toBe(true);
	});

	it('ignores spaces around the username', () => {
		expect(checkCredentials(config, `  ${config.username} `, config.password)).toBe(true);
	});

	it('rejects a wrong username or password', () => {
		expect(checkCredentials(config, 'someone@example.com', config.password)).toBe(false);
		expect(checkCredentials(config, config.username, 'wrong')).toBe(false);
		expect(checkCredentials(config, config.username, `${config.password} `)).toBe(false);
		expect(checkCredentials(config, '', '')).toBe(false);
	});
});

describe('sessions', () => {
	it('accepts a session it created, until it expires', () => {
		const session = createSession(config, NOW);
		expect(verifySession(config, session, NOW)).toBe(true);
		expect(verifySession(config, session, NOW + SESSION_MAX_AGE_S * 1000 - 1)).toBe(true);
		expect(verifySession(config, session, NOW + SESSION_MAX_AGE_S * 1000)).toBe(false);
	});

	it('rejects sessions after the password, username or secret changes', () => {
		const session = createSession(config, NOW);
		expect(verifySession({ ...config, password: 'new password' }, session, NOW)).toBe(false);
		expect(verifySession({ ...config, username: 'other' }, session, NOW)).toBe(false);
		expect(verifySession({ ...config, secret: 'y'.repeat(32) }, session, NOW)).toBe(false);
	});

	it('rejects a session whose expiry was changed', () => {
		const [, sig] = createSession(config, NOW).split('.');
		const later = NOW + SESSION_MAX_AGE_S * 1000 * 10;
		expect(verifySession(config, `${later}.${sig}`, NOW)).toBe(false);
	});

	it('rejects missing and malformed values', () => {
		for (const value of [undefined, '', 'abc', '123', '123.', '.sig', 'x.y', '1.2.3']) {
			expect(verifySession(config, value, NOW)).toBe(false);
		}
	});
});

describe('safeRedirect', () => {
	it('keeps paths on this site, including the query', () => {
		expect(safeRedirect('/')).toBe('/');
		expect(safeRedirect('/invoices/abc?from=2026-07-01&to=2026-09-30')).toBe(
			'/invoices/abc?from=2026-07-01&to=2026-09-30'
		);
	});

	it('falls back to the front page for anything else', () => {
		for (const target of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example']) {
			expect(safeRedirect(target)).toBe('/');
		}
	});
});

describe('LoginThrottle', () => {
	it(`blocks an address after ${MAX_FAILURES} failures, for the rest of the window`, () => {
		const throttle = new LoginThrottle();
		for (let i = 0; i < MAX_FAILURES; i++) {
			expect(throttle.isBlocked('1.2.3.4', NOW)).toBe(false);
			throttle.recordFailure('1.2.3.4', NOW);
		}
		expect(throttle.isBlocked('1.2.3.4', NOW)).toBe(true);
		expect(throttle.isBlocked('5.6.7.8', NOW)).toBe(false);
		expect(throttle.isBlocked('1.2.3.4', NOW + FAILURE_WINDOW_MS)).toBe(false);
	});

	it('forgets failures after a successful login', () => {
		const throttle = new LoginThrottle();
		for (let i = 0; i < MAX_FAILURES - 1; i++) throttle.recordFailure('1.2.3.4', NOW);
		throttle.recordSuccess('1.2.3.4');
		throttle.recordFailure('1.2.3.4', NOW);
		expect(throttle.isBlocked('1.2.3.4', NOW)).toBe(false);
	});
});
