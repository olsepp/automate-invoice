import { prefersReducedMotion } from 'svelte/motion';

/**
 * A transition duration in ms, or 0 when the user prefers reduced motion. Use it for every
 * transition: `transition:slide={{ duration: motion(200) }}`.
 */
export function motion(ms: number, reduce = prefersReducedMotion.current): number {
	return reduce ? 0 : ms;
}
