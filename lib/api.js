const pkg = require('../package.json');
const {
	API_BASE, BASE_URL, CACHE_TTL, CACHE_MAX_SIZE, REQUEST_TIMEOUT_MS, DEFAULT_RETRY_AFTER_S,
} = require('./constants');
const log = require('./logger');

const cache = new Map();
const inflight = new Map();
let blockedUntil = 0;

/** An API failure. `status` is the HTTP status (0 for network errors/timeouts); `retryAfter` is in seconds. */
class ApiError extends Error {
	constructor(message, { status = 0, retryAfter = 0 } = {}) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.retryAfter = retryAfter;
	}

	get rateLimited() {
		return this.status === 429;
	}
}

function pruneCache() {
	const now = Date.now();
	for (const [key, entry] of cache) {
		if (now - entry.time > CACHE_TTL) cache.delete(key);
	}
	if (cache.size > CACHE_MAX_SIZE) {
		const excess = cache.size - CACHE_MAX_SIZE;
		const keys = [...cache.keys()].slice(0, excess);
		for (const key of keys) cache.delete(key);
	}
}

setInterval(pruneCache, 60_000).unref();

/** Seconds left of an active rate-limit block, or 0. */
function rateLimitedFor() {
	return Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));
}

function parseRetryAfter(res) {
	const seconds = Number.parseInt(res.headers.get('retry-after'), 10);
	return Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_S;
}

/**
 * GET one URL as JSON. Network errors, timeouts and 5xx are retried `retries` times; 4xx are not.
 * A 429 is never retried: it opens a block so no further calls are made until Retry-After passes,
 * because retrying a rate-limited API only makes it worse.
 */
async function request(url, { retries = 1, timeout = REQUEST_TIMEOUT_MS } = {}) {
	const wait = rateLimitedFor();
	if (wait > 0) throw new ApiError('API rate limit active', { status: 429, retryAfter: wait });

	let lastError;
	for (let attempt = 0; attempt <= retries; attempt++) {
		try {
			const res = await fetch(url, {
				headers: { 'Accept': 'application/json', 'User-Agent': `hat-man/${pkg.version}` },
				signal: AbortSignal.timeout(timeout),
			});
			if (res.status === 429) {
				const retryAfter = parseRetryAfter(res);
				blockedUntil = Date.now() + retryAfter * 1000;
				log.warn(`API rate limited; pausing requests for ${retryAfter}s`);
				throw new ApiError('API rate limited', { status: 429, retryAfter });
			}
			if (!res.ok) throw new ApiError(`API error: ${res.status}`, { status: res.status });
			return await res.json();
		}
		catch (err) {
			lastError = err instanceof ApiError ? err : new ApiError(err.name === 'TimeoutError' ? 'API request timed out' : `API request failed: ${err.message}`);
			const retryable = lastError.status === 0 || lastError.status >= 500;
			if (!retryable || attempt === retries) break;
			log.warn(`API retry for ${url.replace(API_BASE, '')}: ${lastError.message}`);
		}
	}
	throw lastError;
}

/** Cache + de-duplicate concurrent identical requests (several users asking for the same thing). */
async function cached(key, load) {
	const hit = cache.get(key);
	if (hit && Date.now() - hit.time < CACHE_TTL) return hit.data;

	if (inflight.has(key)) return inflight.get(key);
	const pending = load()
		.then((data) => {
			cache.set(key, { data, time: Date.now() });
			return data;
		})
		.finally(() => inflight.delete(key));
	inflight.set(key, pending);
	return pending;
}

async function apiSearch(endpoint, search, extraParams = {}, options = {}) {
	const params = new URLSearchParams({ search, per_page: '25', ...extraParams });
	return cached(`${endpoint}?${params}`, async () => {
		const json = await request(`${API_BASE}/${endpoint}?${params}`, options);
		return json.data || [];
	});
}

async function apiFetch(path, options = {}) {
	return cached(path, () => request(`${API_BASE}${path}`, options));
}

/** One page of a list endpoint, with the paging info. Used to build the autocomplete indexes. */
async function apiPage(endpoint, page, extraParams = {}, options = {}) {
	const params = new URLSearchParams({ per_page: '100', page: String(page), ...extraParams });
	const json = await request(`${API_BASE}/${endpoint}?${params}`, options);
	return { items: json.data || [], lastPage: json.meta?.last_page ?? json.last_page ?? 1 };
}

function pageUrl(path) {
	return `${BASE_URL}${path}`;
}

/** Image paths from the API (`tos/assets/x.jpg`) are served from the site's public storage. */
function imageUrl(path) {
	if (!path) return null;
	if (path.startsWith('http')) return path;
	return `${BASE_URL}/storage/${path.replace(/^\/+/, '')}`;
}

function multiResultEmbed(search, items, formatLine) {
	return { paginated: true, title: `Multiple Results for "${search}"`, items, formatLine };
}

/**
 * Find a result whose value in any of the given fields is a case-insensitive exact match for `search`, so typing
 * the full name returns that record directly instead of a picker that also lists longer names starting with it.
 */
function findExactMatch(items, search, fields) {
	if (!items?.length || !search) return null;
	const needle = String(search).trim().toLowerCase();
	if (!needle) return null;
	return items.find((item) => fields.some((f) => String(item?.[f] ?? '').toLowerCase() === needle)) ?? null;
}

/** Test helper: forget cached responses and any rate-limit block. */
function resetForTests() {
	cache.clear();
	inflight.clear();
	blockedUntil = 0;
}

module.exports = {
	ApiError, apiSearch, apiFetch, apiPage, pageUrl, imageUrl, multiResultEmbed, findExactMatch, rateLimitedFor, resetForTests,
};
