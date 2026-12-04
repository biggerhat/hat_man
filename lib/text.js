/**
 * Escapes the Markdown that would render in text other people wrote (links, bold, mentions). Discord's own
 * escapeMarkdown leaves [ and ] alone, so a name like "x](https://evil.example) y [" would still become a link.
 */
function escapeText(value) {
	return String(value ?? '').replace(/[\\[\]*_~|`<>]/g, '\\$&');
}

/** "ten_thunders" -> "Ten Thunders". */
function label(value) {
	return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

module.exports = { escapeText, label };
