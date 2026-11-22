import { describe, expect, it } from 'vitest';
import { motion } from './motion.ts';

describe('motion', () => {
	it('keeps the duration normally', () => {
		expect(motion(150, false)).toBe(150);
	});

	it('is 0 with reduced motion', () => {
		expect(motion(150, true)).toBe(0);
	});

	it('defaults to full motion where the preference is unknown (server)', () => {
		expect(motion(200)).toBe(200);
	});
});
