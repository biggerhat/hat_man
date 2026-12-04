const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./helpers');
const api = require('../lib/api');

beforeEach(() => api.resetForTests());

test('apiSearch returns data and sends a User-Agent', async () => {
	const calls = mockFetch([{ body: { data: [{ name: 'Dokkaebi' }] } }]);
	const data = await api.apiSearch('units', 'dok');
	assert.deepEqual(data, [{ name: 'Dokkaebi' }]);
	assert.match(calls[0].options.headers['User-Agent'], /^hat-man\//);
	assert.match(calls[0].url, /\/units\?search=dok&per_page=25$/);
});

test('identical requests are cached', async () => {
	const calls = mockFetch([{ body: { data: [1] } }]);
	await api.apiSearch('actions', 'x');
	await api.apiSearch('actions', 'x');
	assert.equal(calls.length, 1);
});

test('concurrent identical requests share one call', async () => {
	const calls = mockFetch([{ body: { data: [1] } }]);
	await Promise.all([api.apiSearch('actions', 'y'), api.apiSearch('actions', 'y'), api.apiSearch('actions', 'y')]);
	assert.equal(calls.length, 1);
});

test('5xx is retried once, then succeeds', async () => {
	const calls = mockFetch([{ status: 503 }, { body: { data: ['ok'] } }]);
	assert.deepEqual(await api.apiSearch('tokens', 'a'), ['ok']);
	assert.equal(calls.length, 2);
});

test('404 is not retried and exposes the status', async () => {
	const calls = mockFetch([{ status: 404 }]);
	await assert.rejects(api.apiFetch('/units/nope'), (err) => err instanceof api.ApiError && err.status === 404);
	assert.equal(calls.length, 1);
});

test('network errors are retried, then reported as status 0', async () => {
	const calls = mockFetch([new Error('boom')]);
	await assert.rejects(api.apiSearch('tokens', 'b'), (err) => err instanceof api.ApiError && err.status === 0);
	assert.equal(calls.length, 2);
});

test('429 is not retried and blocks further calls until Retry-After passes', async () => {
	const calls = mockFetch([{ status: 429, headers: { 'retry-after': '30' } }]);
	await assert.rejects(api.apiSearch('keywords', 'a'), (err) => err.rateLimited && err.retryAfter === 30);
	assert.equal(calls.length, 1);
	assert.ok(api.rateLimitedFor() > 0 && api.rateLimitedFor() <= 30);

	await assert.rejects(api.apiSearch('keywords', 'other'), (err) => err.rateLimited);
	assert.equal(calls.length, 1, 'no request is made while blocked');
});

test('findExactMatch is case-insensitive across fields and returns null for no match', () => {
	const items = [{ name: 'Dokkaebi Pack', display_name: 'Dokkaebi Pack' }, { name: 'Dokkaebi', display_name: 'Dokkaebi' }];
	assert.equal(api.findExactMatch(items, ' dokkaebi ', ['display_name']).name, 'Dokkaebi');
	assert.equal(api.findExactMatch(items, 'dok', ['display_name']), null);
	assert.equal(api.findExactMatch([], 'x', ['name']), null);
});
