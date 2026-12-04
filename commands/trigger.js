const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip, suits } = require('../lib/format');

module.exports = {
	name: 'trigger',
	aliases: [],
	description: 'Look up a trigger',
	autocompleteEndpoint: 'triggers',
	slash: new SlashCommandBuilder()
		.setName('trigger')
		.setDescription('Look up a trigger')
		.addStringOption((opt) => opt.setName('query').setDescription('Trigger name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('triggers', search, {
			line: (t) => `${suits(t.suits)} **${clean(t.name)}**`.trim(),
			build(trigger) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(`${suits(trigger.suits)} ${clean(trigger.name)}`.trim())
					.setURL(pageUrl('/tos/triggers'))
					.setDescription(clip(clean(trigger.body) || 'No rules text.', 4096));
				if (trigger.timing_label) embed.addFields({ name: 'Timing', value: trigger.timing_label, inline: true });
				return embed;
			},
		});
	},
};
