const OPENERS = [
	'The clerk sets the page down.',
	'The clerk sighs.',
	'The clerk taps the form.',
	'The clerk slides the page back.',
	'The Yeti groans from the next room.',
	'The clerk pinches the bridge of his nose.'
] as const;

let cursor = -1;

export function openerLines(): readonly string[] {
	return OPENERS;
}

/** Next line in the rotation. The same line never comes back twice in a row. */
export function nextOpener(): string {
	cursor = (cursor + 1) % OPENERS.length;
	return OPENERS[cursor];
}
