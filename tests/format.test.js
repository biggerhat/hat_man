const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
	clean, suits, clip, actionStats, actionBlock,
} = require('../lib/format');

test('clean turns game symbols into words and suit emoji, and drops unknown braces', () => {
	assert.equal(clean('Within {pulse} 6 of a {morale} Action.'), 'Within Pulse 6 of a Morale Action.');
	assert.equal(clean('{T} Radio in Enemy Movements\n{6} Eureka!'), '📖 Tome Radio in Enemy Movements\n6 Eureka!');
	assert.equal(clean('Take a {{turncard}}.'), 'Take a Turn Card.');
	assert.equal(clean('line\r\n\r\n\r\n\r\nend  '), 'line\n\nend');
	assert.equal(clean(null), '');
});

test('suits turns trigger suit letters into emoji and keeps everything else', () => {
	assert.equal(suits('MC'), '🎭🐦');
	assert.equal(suits('R6'), '🐏6');
	assert.equal(suits(null), '');
});

test('clip shortens to the limit with an ellipsis and leaves short text alone', () => {
	assert.equal(clip('short', 10), 'short');
	assert.equal(clip('a long sentence here', 10), 'a long se…');
	assert.equal(clip('a long sentence here', 10).length, 10);
});

test('actionStats lists only the stats an action has', () => {
	assert.equal(actionStats({ av: 6, av_target: 'Df', range: '2', strength: 2, is_piercing: true }), 'AV 6 vs Df · Rng 2 · Str 2 · Piercing');
	assert.equal(actionStats({ av: null, tn: 12, range: null, strength: null }), 'TN 12');
	assert.equal(actionStats({ av: 0, av_target: null }), 'AV 0');
	assert.equal(actionStats({}), '');
});

test('actionBlock shows the name, stats, rules text and triggers', () => {
	const block = actionBlock({
		name: 'Bangmangi', av: 6, av_target: 'Df', range: '2', strength: 2, body: 'Hit hard.',
		triggers: [{ name: 'Stability', suits: 'C', body: 'This unit gains a Reinforcement Token.' }],
	});
	assert.equal(block, '**Bangmangi** (AV 6 vs Df · Rng 2 · Str 2)\nHit hard.\n🐦 **Stability**: This unit gains a Reinforcement Token.');
});
