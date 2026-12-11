import { describe, expect, it } from 'vitest';
import { DEFAULT_ITEM, normalizeItemCode, parseItem, readItems } from './item.ts';

const url = (search: string) => new URL(`http://localhost/${search}`);

describe('parseItem', () => {
	it('reads the item param', () => {
		expect(parseItem(url('?item=palk'))).toBe('palk');
		expect(parseItem(url('?item=%20palk%20'))).toBe('palk');
	});

	it('falls back to metsamat when the param is missing, blank or too long', () => {
		expect(DEFAULT_ITEM).toBe('metsamat');
		expect(parseItem(url(''))).toBe('metsamat');
		expect(parseItem(url('?item=%20'))).toBe('metsamat');
		expect(parseItem(url(`?item=${'x'.repeat(101)}`))).toBe('metsamat');
	});
});

describe('normalizeItemCode', () => {
	it('trims, and rejects empty values', () => {
		expect(normalizeItemCode(' palk ')).toBe('palk');
		expect(normalizeItemCode('')).toBeNull();
		expect(normalizeItemCode(null)).toBeNull();
	});
});

describe('readItems', () => {
	it('maps Merit items and sorts them by name', () => {
		expect(
			readItems([
				{ ItemId: '1', Code: 'metsamat', Name: 'Metsamaterjal', UnitofMeasureName: 'tm' },
				{ ItemId: '2', Code: 'kute', Name: 'Küttepuu', UnitofMeasureName: 'rm' },
				{ ItemId: '3', Code: 'teenus', Name: '', Description: 'Väljavedu' }
			])
		).toEqual([
			{ code: 'kute', name: 'Küttepuu', unit: 'rm' },
			{ code: 'metsamat', name: 'Metsamaterjal', unit: 'tm' },
			{ code: 'teenus', name: 'Väljavedu', unit: null }
		]);
	});

	it('drops entries without a code and keeps duplicate codes once', () => {
		expect(
			readItems([{ Name: 'No code' }, null, { Code: 'a', Name: 'A' }, { Code: 'a', Name: 'A2' }])
		).toEqual([{ code: 'a', name: 'A', unit: null }]);
	});

	it('returns no items for a response that is not a list', () => {
		expect(readItems({ Message: 'error' })).toEqual([]);
	});
});
