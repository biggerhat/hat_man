const SUIT_ICONS = { C: '🐦 Crow', M: '🎭 Mask', R: '🐏 Ram', T: '📖 Tome' };
const SUIT_SHORT = { C: '🐦', M: '🎭', R: '🐏', T: '📖' };

const WORDS = {
	crow: '🐦 Crow',
	crows: '🐦 Crow',
	mask: '🎭 Mask',
	masks: '🎭 Mask',
	ram: '🐏 Ram',
	rams: '🐏 Ram',
	tome: '📖 Tome',
	tomes: '📖 Tome',
	melee: 'Melee',
	missile: 'Missile',
	magic: 'Magic',
	pulse: 'Pulse',
	aura: 'Aura',
	morale: 'Morale',
	turncard: 'Turn Card',
	cardturn: 'Turn Card',
};

/**
 * Game text from the API holds symbols as `{pulse}`, `{T}` (a Fate suit) or `{6}` (a number). Discord has no icon
 * for them, so they become a word or a suit emoji, and anything unknown just loses its braces.
 */
function clean(value) {
	return String(value ?? '')
		.replace(/\r\n?/g, '\n')
		.replace(/\{\{?([^{}]+?)\}?\}/g, (_, tag) => WORDS[tag.toLowerCase()] ?? SUIT_ICONS[tag] ?? tag)
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** "MC" -> "🎭🐦". Anything that is not a suit letter is kept as written. */
function suits(value) {
	return String(value ?? '').split('').map((c) => SUIT_SHORT[c] ?? c).join('');
}

/** Cut text to a Discord limit without leaving a dangling half word. */
function clip(value, max) {
	const text = String(value ?? '');
	return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** The one-line summary of an action: "AV 6 vs Df · Rng 2 · Str 2 · Piercing". */
function actionStats(action) {
	const parts = [];
	if (action.av !== null && action.av !== undefined) parts.push(`AV ${action.av}${action.av_target ? ` vs ${action.av_target}` : ''}`);
	if (action.tn !== null && action.tn !== undefined) parts.push(`TN ${action.tn}`);
	if (action.range) parts.push(`Rng ${clean(action.range)}`);
	if (action.strength !== null && action.strength !== undefined) parts.push(`Str ${action.strength}`);
	if (action.is_piercing) parts.push('Piercing');
	if (action.is_accurate) parts.push('Accurate');
	if (action.is_area) parts.push('Area');
	return parts.join(' · ');
}

/** An action as Discord text: bold name, its stats, its rules text and its triggers. */
function actionBlock(action) {
	const lines = [`**${clean(action.name)}**${actionStats(action) ? ` (${actionStats(action)})` : ''}`];
	if (action.usage_limit_label) lines[0] += ` · ${action.usage_limit_label}`;
	if (action.body) lines.push(clean(action.body));
	for (const t of action.triggers || []) {
		lines.push(`${suits(t.suits)} **${clean(t.name)}**${t.body ? `: ${clean(t.body)}` : ''}`);
	}
	return lines.join('\n');
}

module.exports = {
	clean, suits, clip, actionStats, actionBlock,
};
