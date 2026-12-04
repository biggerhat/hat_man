const BASE_URL = process.env.API_BASE_URL || 'https://biggerhat.net';

module.exports = {
	BASE_URL,
	API_BASE: `${BASE_URL}/api/v1/tos`,
	EMBED_COLOR: 0x2E4A3A,
	ACCENT_COLOR: 0x685A2D,
	CACHE_TTL: 5 * 60 * 1000,
	CACHE_MAX_SIZE: 500,
	COOLDOWN_MS: 3000,
	// The API allows 30 requests a minute per IP, shared by every Discord user.
	REQUEST_TIMEOUT_MS: 8000,
	AUTOCOMPLETE_TIMEOUT_MS: 2000,
	DEFAULT_RETRY_AFTER_S: 60,
	// Name lists used for autocomplete are loaded once and filtered locally.
	INDEX_TTL: 30 * 60 * 1000,
	INDEX_MAX_PAGES: 20,
	// After a failed name-list download, wait this long before trying again (typing must not hammer a struggling API).
	INDEX_RETRY_MS: 60 * 1000,
};
