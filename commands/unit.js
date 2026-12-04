const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl, imageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip, actionBlock } = require('../lib/format');

const title = (u) => (u.title ? `${u.name}, ${u.title}` : u.name);

function unitUrl(unit) {
	const sculpt = (unit.sculpts || []).find((s) => s.slug);
	return sculpt ? pageUrl(`/tos/units/${sculpt.slug}`) : pageUrl('/tos/units');
}

function sideFields(side) {
	const stats = `Speed ${side.speed} · Defense ${side.defense} · Willpower ${side.willpower} · Armor ${side.armor}`;
	const abilities = (side.abilities || []).map((a) => `**${clean(a.name)}**: ${clean(a.body)}`);
	const fields = [{ name: `${side.side_label}`, value: clip([stats, ...abilities].join('\n'), 1024) }];
	for (const action of side.actions || []) {
		fields.push({ name: `${side.side_label} action`, value: clip(actionBlock(action), 1024) });
	}
	return fields;
}

/** The text version of a unit, used only when it has no card image to show. */
function withText(embed, unit) {
	const meta = [
		unit.restriction_label ? `${unit.restriction_label} only` : null,
		...(unit.allegiances || []).map((a) => a.name),
		...(unit.special_unit_rules || []).map((r) => r.name),
	].filter(Boolean);
	const description = [
		`**${unit.scrip} scrip**${meta.length ? ` · ${meta.join(' · ')}` : ''}`,
		unit.tactics ? `Tactics: ${clean(unit.tactics)}` : null,
		unit.description ? clean(unit.description) : null,
	].filter(Boolean).join('\n');
	embed.setDescription(clip(description, 4096));
	const fields = (unit.sides || []).flatMap(sideFields).slice(0, 25);
	if (fields.length) embed.addFields(fields);
	return embed;
}

module.exports = {
	name: 'unit',
	aliases: [],
	description: 'Look up a unit and its stats, abilities and actions',
	autocompleteEndpoint: 'units',
	slash: new SlashCommandBuilder()
		.setName('unit')
		.setDescription('Look up a unit and its stats, abilities and actions')
		.addStringOption((opt) => opt.setName('query').setDescription('Unit name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('units', search, {
			line: (u) => `[${title(u)}](${unitUrl(u)})${u.scrip ? ` · ${u.scrip} scrip` : ''}`,
			build(unit) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(title(unit))
					.setURL(unitUrl(unit));
				const sculpts = unit.sculpts || [];
				const image = imageUrl(sculpts.find((s) => s.combination_image)?.combination_image ?? sculpts.find((s) => s.front_image)?.front_image);
				if (image) return embed.setImage(image);
				return withText(embed, unit);
			},
		});
	},
};
