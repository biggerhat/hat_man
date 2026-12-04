const { apiSearch, findExactMatch, multiResultEmbed } = require('./api');

/**
 * The shared shape of every lookup command: search an endpoint, show one record when there is a single
 * (or exact) match, a paginated picker when there are several, and null when there is none.
 */
async function lookup(endpoint, search, { line, build, params }) {
	const results = await apiSearch(endpoint, search, params);
	if (!results.length) return null;

	const item = results.length === 1 ? results[0] : findExactMatch(results, search, ['name']);
	if (!item) return multiResultEmbed(search, results, line);
	return build(item);
}

module.exports = { lookup };
