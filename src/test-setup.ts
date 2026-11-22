import { vi } from 'vitest';

// Unit tests must never reach Merit (or anything else) over the network: every test that
// needs Merit data builds it in memory. Any fetch fails the test loudly instead.
vi.stubGlobal('fetch', (input: unknown) => {
	throw new Error(`Tests must not make network requests (fetch ${String(input)}).`);
});
