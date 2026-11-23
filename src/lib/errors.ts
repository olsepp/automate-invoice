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
	if (status === null)
		message = 'Rakenduse serveriga ei saanud ühendust. Kontrolli, et see töötab.';
	else if (status === 401) message = 'Sessioon on aegunud. Laadi leht uuesti ja logi sisse.';
	else if (status === 502) message = 'Merit ei vastanud ootuspäraselt. Proovi hetke pärast uuesti.';
	// The API's 400 messages are written for people already.
	else if (status === 400 && details) message = details;
	else message = 'Midagi läks valesti.';
	return { message, details };
}
