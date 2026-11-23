/**
 * Client-side calls to the app's own API routes. Failures become an `ApiError` that carries a
 * friendly message for the user and the raw text for "Technical details".
 */
import { friendlyError, type FriendlyError } from '#lib/errors.ts';

export class ApiError extends Error {
	constructor(
		readonly friendly: FriendlyError,
		/** HTTP status, or null when no response arrived. */
		readonly status: number | null
	) {
		super(friendly.details || friendly.message);
	}
}

export function isAbortError(error: unknown): boolean {
	return error instanceof DOMException && error.name === 'AbortError';
}

/** Any thrown value, as the UI shows it. */
export function toFriendlyError(error: unknown): FriendlyError {
	if (error instanceof ApiError) return error.friendly;
	return friendlyError(500, error instanceof Error ? error.message : String(error));
}

/** GETs JSON from an API route. Aborting rejects with the fetch's AbortError, untouched. */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
	let response: Response;
	try {
		response = await fetch(url, { signal });
	} catch (error) {
		if (isAbortError(error)) throw error;
		const message = error instanceof Error ? error.message : String(error);
		throw new ApiError(friendlyError(null, message), null);
	}

	if (!response.ok) {
		const body = (await response.json().catch(() => null)) as { message?: string } | null;
		const details = body?.message ?? `Päring ebaõnnestus olekukoodiga ${response.status}.`;
		throw new ApiError(friendlyError(response.status, details), response.status);
	}
	return (await response.json()) as T;
}
