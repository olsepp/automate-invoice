/**
 * A boolean that follows `source`, but turns on only after `source` has been true for `ms`.
 * Loading indicators use it, so a fast load doesn't flash a spinner. Create it during
 * component initialisation (it uses `$effect`).
 */
export class Delayed {
	current = $state(false);

	constructor(source: () => boolean, ms = 300) {
		$effect(() => {
			if (!source()) {
				this.current = false;
				return;
			}
			const timer = setTimeout(() => (this.current = true), ms);
			return () => clearTimeout(timer);
		});
	}
}
