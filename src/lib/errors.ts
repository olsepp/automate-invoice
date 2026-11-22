/** A failed request, as the UI shows it: a friendly sentence, and the raw text for details. */
export interface FriendlyError {
	/** A sentence for the user. */
	message: string;
	/** The raw error text, for a collapsed "Technical details". */
	details: string;
}

/**
 * Maps a failed API request to a message for the user. `status` is null when the request
 * never got a response (network failure).
 */
export function friendlyError(status: number | null, details: string): FriendlyError {
	let message: string;
	if (status === null) message = "Couldn't reach the app server. Check that it's running.";
	else if (status === 502) message = "Merit didn't respond as expected. Try again in a moment.";
	// The API's 400 messages are written for people already.
	else if (status === 400 && details) message = details;
	else message = 'Something went wrong.';
	return { message, details };
}
