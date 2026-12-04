const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./helpers');
const api = require('../lib/api');
const autocomplete = require('../lib/autocomplete');

beforeEach(() => {
	api.resetForTests();
	autocomplete.resetForTests();
});

test('match: prefix matches first, then substring, case-insensitive, capped', () => {
	const names = ['Bad Juju', 'Judge', 'Jury', 'Ju-On', 'Rujuxi'];
	assert.deepEqual(autocomplete.match(names, 'ju'), ['Judge', 'Jury', 'Ju-On', 'Bad Juju', 'Rujuxi']);
	assert.deepEqual(autocomplete.match(names, 'JU', 2), ['Judge', 'Jury']);
	assert.deepEqual(autocomplete.match(names, ''), []);
});

test('suggest downloads the name list once, then answers locally with no more API calls', async () => {
	const calls = mockFetch([
		{ body: { data: [{ name: 'Alpha' }, { name: 'Beta' }], meta: { last_page: 2 } } },
		{ body: { data: [{ name: 'Alpine' }], meta: { last_page: 2 } } },
	]);
	const opts = { endpoint: 'actions', fallback: async () => [{ name: 'Fallback' }] };

	// First call: index still loading, so the fallback answers.
	assert.deepEqual(await autocomplete.suggest('al', opts), ['Fallback']);
	await new Promise((resolve) => setTimeout(resolve, 50));
	assert.equal(calls.length, 2, 'two index pages downloaded');

	assert.deepEqual(await autocomplete.suggest('al', opts), ['Alpha', 'Alpine']);
	assert.deepEqual(await autocomplete.suggest('bet', opts), ['Beta']);
	assert.equal(calls.length, 2, 'no further API calls while typing');
});

test('suggest returns [] when the index cannot load and there is no fallback', async () => {
	mockFetch([{ status: 500 }]);
	assert.deepEqual(await autocomplete.suggest('x', { endpoint: 'tokens' }), []);
});
