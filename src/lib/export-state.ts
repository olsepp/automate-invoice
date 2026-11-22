import type { EmtaExport } from '#lib/emta.ts';
import type { FriendlyError } from '#lib/errors.ts';

/** Progress of "Prepare XML file". Owned by the page, so a period change can reset it. */
export type ExportState =
	| { status: 'idle' }
	| { status: 'preparing' }
	| { status: 'done'; result: EmtaExport }
	| { status: 'error'; error: FriendlyError };
