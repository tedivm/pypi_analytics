const NORMALIZED_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 128;

/**
 * Normalize a PyPI project name per PEP 503: lowercase and collapse runs of
 * hyphens, underscores, and periods into a single hyphen.
 */
export function normalizePackageName(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/[-_.]+/g, '-');
}

/** Loose normalization for partial search terms (does not collapse separators). */
export function normalizeSearchTerm(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/[-_.]+/g, '-');
}

/** True when a name is a valid PEP 503-normalized PyPI project name. */
export function isValidPackageName(name: string): boolean {
	return name.length > 0 && name.length <= MAX_NAME_LENGTH && NORMALIZED_NAME_RE.test(name);
}

/** Validate and normalize user input in one step. */
export function validatePackageName(input: string): string | null {
	const normalized = normalizePackageName(input);
	return isValidPackageName(normalized) ? normalized : null;
}
