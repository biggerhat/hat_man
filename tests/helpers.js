/** Replace global fetch with a scripted fake. Each reply is { status, body, headers } or an Error to throw. */
function mockFetch(replies) {
	const calls = [];
	const queue = [...replies];
	global.fetch = async (url, options) => {
		calls.push({ url: String(url), options });
		const next = queue.length > 1 ? queue.shift() : queue[0];
		if (next instanceof Error) throw next;
		const status = next.status ?? 200;
		return {
			ok: status >= 200 && status < 300,
			status,
			headers: { get: (name) => (next.headers || {})[name.toLowerCase()] ?? null },
			json: async () => next.body,
		};
	};
	return calls;
}

module.exports = { mockFetch };
