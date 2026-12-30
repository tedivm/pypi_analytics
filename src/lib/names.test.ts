import { describe, expect, it } from 'vitest';
import {
	isValidPackageName,
	normalizePackageName,
	normalizeSearchTerm,
	validatePackageName
} from './names';

describe('package name helpers', () => {
	it('normalizes names per PEP 503', () => {
		expect(normalizePackageName('  Scikit_Learn ')).toBe('scikit-learn');
		expect(normalizePackageName('Foo...Bar__Baz--Qux')).toBe('foo-bar-baz-qux');
	});

	it('validates normalized names', () => {
		expect(isValidPackageName('requests')).toBe(true);
		expect(isValidPackageName('scikit-learn')).toBe(true);
		expect(isValidPackageName('zope.interface')).toBe(false);
		expect(isValidPackageName('a--b')).toBe(false);
		expect(isValidPackageName('-leading')).toBe(false);
		expect(isValidPackageName('has space')).toBe(false);
		expect(isValidPackageName('')).toBe(false);
	});

	it('validates and normalizes together', () => {
		expect(validatePackageName('Django')).toBe('django');
		expect(validatePackageName('invalid name!')).toBeNull();
	});

	it('loosely normalizes partial search terms', () => {
		expect(normalizeSearchTerm('  Scikit_Learn ')).toBe('scikit-learn');
		expect(normalizeSearchTerm('foo__bar')).toBe('foo-bar');
	});
});
