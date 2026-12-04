const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

module.exports = {
	name: 'ability',
	aliases: [],
	description: 'Look up an ability',
	autocompleteEndpoint: 'abilities',
	slash: new SlashCommandBuilder()
		.setName('ability')
		.setDescription('Look up an ability')
		.addStringOption((opt) => opt.setName('query').setDescription('Ability name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('abilities', search, {
			line: (a) => `**${clean(a.name)}**${a.allegiance ? ` · ${a.allegiance.name}` : ''}`,
			build(ability) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(clean(ability.name))
					.setURL(pageUrl('/tos/abilities'))
					.setDescription(clip(clean(ability.body) || 'No rules text.', 4096));
				if (ability.allegiance) embed.addFields({ name: 'Allegiance', value: ability.allegiance.name, inline: true });
				else if (ability.is_general) embed.addFields({ name: 'Allegiance', value: 'General (any)', inline: true });
				if (ability.usage_limit_label) embed.addFields({ name: 'Usage', value: ability.usage_limit_label, inline: true });
				return embed;
			},
		});
	},
};
