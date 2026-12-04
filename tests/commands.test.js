const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { mockFetch } = require('./helpers');
const api = require('../lib/api');
const unit = require('../commands/unit');
const asset = require('../commands/asset');
const stratagem = require('../commands/stratagem');
const action = require('../commands/action');
const ability = require('../commands/ability');
const trigger = require('../commands/trigger');
const rule = require('../commands/rule');
const allegiance = require('../commands/allegiance');
const card = require('../commands/card');

beforeEach(() => api.resetForTests());

const fields = (embed) => Object.fromEntries(embed.data.fields.map((f) => [f.name, f.value]));

const bangmangi = {
	id: 173, name: 'Bangmangi - Dokkaebi Glory', slug: 'bangmangi', body: null, av: 6, av_target: 'Df', tn: null, range: '2', strength: 2,
	is_piercing: false, is_accurate: false, is_area: false, usage_limit_label: null,
	triggers: [{ name: 'Stability', suits: 'C', body: 'This unit gains a Reinforcement Token.' }],
};

const dokkaebi = {
	name: 'Dokkaebi', title: null, slug: 'dokkaebi-sksB', scrip: 4, tactics: null, description: null, restriction_label: null,
	sides: [
		{
			side: 'glory', side_label: 'Glory', speed: 6, defense: 6, willpower: 6, armor: 8,
			abilities: [{ name: 'Elemental Guardian', body: 'Fireteams within {aura}3 gain +1 Df.' }], actions: [bangmangi],
		},
		{
			side: 'standard', side_label: 'Standard', speed: 5, defense: 5, willpower: 5, armor: 7, abilities: [], actions: [],
		},
	],
	sculpts: [{
		slug: 'dokkaebi-front-aBcD', front_image: 'tos/sculpts/dok.jpg', combination_image: 'tos/sculpts/dok-combined.jpg',
	}],
	allegiances: [{ name: 'Kimon' }],
	special_unit_rules: [{ name: 'Fireteam' }],
};

test('unit: a unit with a card image shows only the title, link and combined card image', async () => {
	const calls = mockFetch([{ body: { data: [dokkaebi] } }]);
	const embed = await unit.execute('Dokkaebi');
	assert.match(calls[0].url, /\/api\/v1\/tos\/units\?search=Dokkaebi&per_page=25$/);
	assert.equal(embed.data.title, 'Dokkaebi');
	assert.equal(embed.data.url, 'https://biggerhat.net/tos/units/dokkaebi-front-aBcD');
	assert.equal(embed.data.image.url, 'https://biggerhat.net/storage/tos/sculpts/dok-combined.jpg');
	assert.equal(embed.data.description, undefined);
	assert.equal(embed.data.fields, undefined);
});

test('unit: without any image it falls back to the text: both sides with stats, abilities, actions and triggers', async () => {
	mockFetch([{ body: { data: [{ ...dokkaebi, sculpts: [] }] } }]);
	const embed = await unit.execute('Dokkaebi');
	assert.equal(embed.data.image, undefined);
	assert.match(embed.data.description, /\*\*4 scrip\*\* · Kimon · Fireteam/);
	const f = fields(embed);
	assert.match(f.Glory, /Speed 6 · Defense 6 · Willpower 6 · Armor 8/);
	assert.match(f.Glory, /Elemental Guardian\*\*: Fireteams within Aura3 gain \+1 Df\./);
	assert.match(f['Glory action'], /AV 6 vs Df · Rng 2 · Str 2/);
	assert.match(f['Glory action'], /🐦 \*\*Stability\*\*/);
	assert.match(f.Standard, /Speed 5/);
});

test('unit: a long unit never breaks Discord field limits', async () => {
	const big = {
		...dokkaebi,
		sculpts: [],
		sides: [{
			...dokkaebi.sides[0],
			abilities: Array.from({ length: 30 }, (_, i) => ({ name: `Ability ${i}`, body: 'x'.repeat(200) })),
			actions: Array.from({ length: 40 }, () => ({ ...bangmangi, body: 'y'.repeat(2000) })),
		}],
	};
	mockFetch([{ body: { data: [big] } }]);
	const embed = await unit.execute('Dokkaebi');
	assert.ok(embed.data.fields.length <= 25);
	assert.ok(embed.data.fields.every((f) => f.value.length <= 1024 && f.name.length <= 256));
});

test('unit: several matches give a picker, but an exact name wins', async () => {
	const many = [{ ...dokkaebi, name: 'Dokkaebi Pack', slug: 'p' }, dokkaebi];
	mockFetch([{ body: { data: many } }]);
	assert.equal((await unit.execute('Dokkaebi')).data.title, 'Dokkaebi');

	api.resetForTests();
	mockFetch([{ body: { data: many } }]);
	const picker = await unit.execute('dok');
	assert.equal(picker.paginated, true);
	assert.match(picker.formatLine(picker.items[0]), /\[Dokkaebi Pack\]\(https:\/\/biggerhat.net\/tos\/units\/dokkaebi-front-aBcD\) · 4 scrip/);
});

test('unit: a unit with no sculpt falls back to the unit list and still answers', async () => {
	mockFetch([{ body: { data: [{ ...dokkaebi, sculpts: [], title: 'The Guardian' }] } }]);
	const embed = await unit.execute('Dokkaebi');
	assert.equal(embed.data.title, 'Dokkaebi, The Guardian');
	assert.equal(embed.data.url, 'https://biggerhat.net/tos/units');
	assert.equal(embed.data.image, undefined);
});

test('unit: the front image is used when a sculpt has no combined card image', async () => {
	mockFetch([{ body: { data: [{ ...dokkaebi, sculpts: [{ slug: 'a', front_image: 'tos/sculpts/front.jpg', combination_image: null }] }] } }]);
	assert.equal((await unit.execute('Dokkaebi')).data.image.url, 'https://biggerhat.net/storage/tos/sculpts/front.jpg');
});

test('every command returns null when nothing matches', async () => {
	for (const cmd of [unit, asset, stratagem, action, ability, trigger, rule, allegiance, card]) {
		api.resetForTests();
		mockFetch([{ body: { data: [] } }]);
		assert.equal(await cmd.execute('zzz'), null, cmd.name);
	}
});

const assetRecord = {
	name: 'Active Defenses Armor', slug: 'active-defenses-armor-riNq', scrip_cost: 2, disable_count: 1, scrap_count: null, body: null, image_path: 'tos/assets/a.jpg',
	allegiances: [{ name: 'Abyssinia' }], abilities: [{ name: 'Prototype', body: 'May not be Attached when hiring Companies.' }],
};

test('asset, stratagem and card: with an image they show just the title, link and image', async () => {
	mockFetch([{ body: { data: [assetRecord] } }]);
	const a = await asset.execute('active');
	assert.equal(a.data.url, 'https://biggerhat.net/tos/assets/active-defenses-armor-riNq');
	assert.equal(a.data.image.url, 'https://biggerhat.net/storage/tos/assets/a.jpg');
	assert.deepEqual([a.data.description, a.data.fields], [undefined, undefined]);

	api.resetForTests();
	mockFetch([{ body: { data: [{ name: 'Disorienting Spell', slug: 's', tactical_cost: 1, effect: 'x', image_path: 'tos/stratagems/s.jpg' }] } }]);
	const s = await stratagem.execute('disorienting');
	assert.equal(s.data.image.url, 'https://biggerhat.net/storage/tos/stratagems/s.jpg');
	assert.deepEqual([s.data.description, s.data.fields], [undefined, undefined]);

	api.resetForTests();
	mockFetch([{ body: { data: [{ name: 'Abyssinia', slug: 'c', type_label: 'Earth', image_path: 'tos/allegiance_cards/c.jpg', abilities: [{ name: 'A', body: 'b' }] }] } }]);
	const c = await card.execute('abyssinia');
	assert.equal(c.data.image.url, 'https://biggerhat.net/storage/tos/allegiance_cards/c.jpg');
	assert.deepEqual([c.data.description, c.data.fields], [undefined, undefined]);
});

test('asset: without an image it shows cost, counts, allegiances and abilities', async () => {
	mockFetch([{ body: { data: [{ ...assetRecord, image_path: null }] } }]);
	const embed = await asset.execute('active');
	const f = fields(embed);
	assert.equal(embed.data.image, undefined);
	assert.deepEqual([f.Scrip, f.Disable, f.Scrap], ['2', '1', undefined]);
	assert.equal(f.Allegiances, 'Abyssinia');
	assert.match(f.Prototype, /Attached/);
});

test('stratagem: without an image it shows effect, cost and who it belongs to', async () => {
	mockFetch([{ body: { data: [{
		name: 'Disorienting Spell', slug: 'disorienting-spell-1vn6', tactical_cost: 1, effect: 'Name an Order.\r\n\r\nPlace back.', image_path: null, allegiance: null, allegiance_type_label: 'Malifaux',
	}] } }]);
	const embed = await stratagem.execute('disorienting');
	assert.equal(embed.data.description, 'Name an Order.\n\nPlace back.');
	assert.deepEqual(fields(embed), { 'Tactical cost': '1', 'Belongs to': 'Malifaux' });
});

test('action, ability and trigger show their text, stats and suits', async () => {
	mockFetch([{ body: { data: [bangmangi] } }]);
	const a = await action.execute('Bangmangi - Dokkaebi Glory');
	assert.match(a.data.description, /\*\*AV 6 vs Df · Rng 2 · Str 2\*\*/);
	assert.match(Object.keys(fields(a)).join(), /🐦 Stability/);

	api.resetForTests();
	mockFetch([{ body: { data: [{ name: 'Tough', body: 'Ignore {morale} Actions.', is_general: true, allegiance: null, usage_limit_label: 'Once per Turn' }] } }]);
	const b = await ability.execute('tough');
	assert.equal(b.data.description, 'Ignore Morale Actions.');
	assert.deepEqual(fields(b), { Allegiance: 'General (any)', Usage: 'Once per Turn' });

	api.resetForTests();
	mockFetch([{ body: { data: [{ name: 'Critical Strike', suits: 'MR', body: 'Deal +1 damage.', timing_label: 'Default' }] } }]);
	const c = await trigger.execute('critical');
	assert.equal(c.data.title, '🎭🐏 Critical Strike');
	assert.deepEqual(fields(c), { Timing: 'Default' });
});

test('rule, allegiance and card show their descriptions and details', async () => {
	mockFetch([{ body: { data: [{ name: 'Commander', description: 'Only one per Company.' }] } }]);
	assert.equal((await rule.execute('commander')).data.description, 'Only one per Company.');

	api.resetForTests();
	mockFetch([{ body: { data: [{ name: 'Kimon', slug: 'kimon', type_label: 'Malifaux', is_syndicate: true, description: null, logo_path: 'tos/allegiances/k.png' }] } }]);
	const al = await allegiance.execute('kimon');
	assert.deepEqual(fields(al), { Type: 'Malifaux', Syndicate: 'Yes' });
	assert.equal(al.data.thumbnail.url, 'https://biggerhat.net/storage/tos/allegiances/k.png');

	api.resetForTests();
	mockFetch([{ body: { data: [{
		name: 'Abyssinia', slug: 'abyssinia-KEPh', type_label: 'Earth', body: null, image_path: null,
		abilities: [{ name: 'Driven by Genius', body: '{T} Radio in Enemy Movements' }],
	}] } }]);
	const cd = await card.execute('abyssinia');
	assert.equal(cd.data.url, 'https://biggerhat.net/tos/allegiance-cards/abyssinia-KEPh');
	assert.match(fields(cd)['Driven by Genius'], /📖 Tome Radio/);
});

test('every command is listed in /help and has the shape index.js needs', async () => {
	const dir = path.join(__dirname, '..', 'commands');
	const help = (await require('../commands/help').execute()).data.description;
	for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
		const cmd = require(`../commands/${file}`);
		assert.ok(cmd.name && typeof cmd.execute === 'function' && cmd.slash, file);
		assert.equal(cmd.slash.name, cmd.name, `${file}: slash name`);
		assert.ok(help.includes(`/${cmd.name}`), `/${cmd.name} is not in /help`);
		if (cmd.autocompleteEndpoint) assert.ok(cmd.slash.options[0].autocomplete, `${file}: autocomplete`);
	}
});
