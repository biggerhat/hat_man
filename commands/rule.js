const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

module.exports = {
	name: 'rule',
	aliases: ['sur'],
	description: 'Look up a special unit rule (Commander, Titan, Fireteam...)',
	autocompleteEndpoint: 'special-unit-rules',
	slash: new SlashCommandBuilder()
		.setName('rule')
		.setDescription('Look up a special unit rule (Commander, Titan, Fireteam...)')
		.addStringOption((opt) => opt.setName('query').setDescription('Rule name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('special-unit-rules', search, {
			line: (r) => `[${r.name}](${pageUrl('/tos/special-rules')})`,
			build: (rule) => new EmbedBuilder()
				.setColor(EMBED_COLOR)
				.setTitle(rule.name)
				.setURL(pageUrl('/tos/special-rules'))
				.setDescription(clip(clean(rule.description) || 'No description.', 4096)),
		});
	},
};
