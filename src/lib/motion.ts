import { prefersReducedMotion } from 'svelte/motion';

/**
 * A transition duration in ms, or 0 when the user prefers reduced motion. Use it for every
 * transition: `transition:slide={{ duration: motion(200) }}`.
 */
export function motion(ms: number, reduce = prefersReducedMotion.current): number {
	return reduce ? 0 : ms;
}

/**
 * Click handler for in-page links (`href="#export"`): scrolls smoothly (instantly with reduced
 * motion) and moves focus to the target, which should have `tabindex="-1"`.
 */
export function scrollToHash(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
	const target = document.getElementById(event.currentTarget.hash.slice(1));
	if (!target) return;
	event.preventDefault();
	target.scrollIntoView({ behavior: prefersReducedMotion.current ? 'auto' : 'smooth' });
	target.focus({ preventScroll: true });
}
