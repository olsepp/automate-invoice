import type { FriendlyError } from '#lib/errors.ts';
import type { FlowStep } from '#lib/period.ts';

/**
 * Making the XML file. The made file itself lives in the export cache (`#lib/export-cache.ts`),
 * so it survives a visit to an invoice's details page; this is only the job around it.
 */
export type ExportJob =
	| { status: 'idle' }
	/** `step` is where it was started: leaving that step (e.g. with Back) cancels it. */
	| { status: 'preparing'; step: FlowStep; invoiceCount: number }
	| { status: 'error'; error: FriendlyError };
