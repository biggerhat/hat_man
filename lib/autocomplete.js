const { apiPage } = require('./api');
const {
	INDEX_TTL, INDEX_MAX_PAGES, INDEX_RETRY_MS, AUTOCOMPLETE_TIMEOUT_MS,
} = require('./constants');
const log = require('./logger');

const indexes = new Map();
let queue = Promise.resolve();

/**
 * Autocomplete fires on every keystroke, and the API allows only 30 requests a minute for the whole bot.
 * So each endpoint's names are downloaded once (a handful of pages), kept for INDEX_TTL, and filtered
 * locally. Downloads run one at a time so first use of several commands can't burst through the limit.
 */
function keyFor(endpoint, params) {
	return `${endpoint}?${new URLSearchParams(params)}`;
}

async function download(endpoint, params, field) {
	const names = new Set();
	let lastPage = 1;
	for (let page = 1; page <= Math.min(lastPage, INDEX_MAX_PAGES); page++) {
		const res = await apiPage(endpoint, page, params, { retries: 0, timeout: 8000 });
		lastPage = res.lastPage;
		for (const item of res.items) {
			const name = item[field] || item.name;
			if (name) names.add(String(name));
		}
	}
	return [...names].sort((a, b) => a.localeCompare(b));
}

function load(endpoint, params, field) {
	const key = keyFor(endpoint, params);
	const entry = indexes.get(key);
	if (entry?.names && Date.now() - entry.time < INDEX_TTL) return entry.names;
	if (entry?.loading) return entry.names ?? null;
	if (entry && !entry.names && entry.retryAt > Date.now()) return null;

	const record = entry || {
		names: null, time: 0, loading: null, retryAt: 0,
	};
	indexes.set(key, record);
	record.loading = (queue = queue.then(() => download(endpoint, params, field)))
		.then((names) => {
			record.names = names;
			record.time = Date.now();
		})
		.catch((err) => {
			record.retryAt = Date.now() + INDEX_RETRY_MS;
			log.warn(`Autocomplete index for ${endpoint} failed: ${err.message}`);
		})
		.finally(() => {
			record.loading = null;
		});
	queue = record.loading;
	return record.names;
}

/** True while a failed download is being waited out: no suggestions and no fallback calls until it ends. */
function backingOff(endpoint, params) {
	const entry = indexes.get(keyFor(endpoint, params));
	return Boolean(entry && !entry.names && entry.retryAt > Date.now());
}

/** Names matching `query`: prefix matches first, then substring matches, at most `limit`. */
function match(names, query, limit = 25) {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	const starts = [];
	const contains = [];
	for (const name of names) {
		const lower = name.toLowerCase();
		if (lower.startsWith(q)) starts.push(name);
		else if (lower.includes(q)) contains.push(name);
		if (starts.length >= limit) break;
	}
	return [...starts, ...contains].slice(0, limit);
}

/**
 * Suggestions for an autocomplete box. Never waits on the network: while the index is still loading
 * (first use) it falls back to one quick, un-retried API search so the user still sees suggestions.
 */
async function suggest(query, { endpoint, field = 'name', params = {}, fallback }) {
	const names = load(endpoint, params, field);
	if (names) return match(names, query);
	if (!fallback || backingOff(endpoint, params)) return [];
	try {
		const results = await fallback(endpoint, query, { per_page: '10', ...params }, { retries: 0, timeout: AUTOCOMPLETE_TIMEOUT_MS });
		return [...new Set(results.map((r) => String(r[field] || r.name || '')).filter(Boolean))].slice(0, 25);
	}
	catch {
		return [];
	}
}

function resetForTests() {
	indexes.clear();
	queue = Promise.resolve();
}

module.exports = { suggest, match, resetForTests };
