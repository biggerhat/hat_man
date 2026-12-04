const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip, actionStats, suits } = require('../lib/format');

module.exports = {
	name: 'action',
	aliases: [],
	description: 'Look up an action and its triggers',
	autocompleteEndpoint: 'actions',
	slash: new SlashCommandBuilder()
		.setName('action')
		.setDescription('Look up an action and its triggers')
		.addStringOption((opt) => opt.setName('query').setDescription('Action name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('actions', search, {
			line: (a) => `**${clean(a.name)}**${actionStats(a) ? ` · ${actionStats(a)}` : ''}`,
			build(action) {
				const description = [
					actionStats(action) ? `**${actionStats(action)}**` : null,
					action.usage_limit_label ? `*${action.usage_limit_label}*` : null,
					action.body ? clean(action.body) : null,
				].filter(Boolean).join('\n');

				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(clean(action.name))
					.setURL(pageUrl('/tos/actions'))
					.setDescription(clip(description || 'No rules text.', 4096));
				if (action.types?.length) embed.addFields({ name: 'Type', value: action.types.map((t) => t.label).join(', '), inline: true });
				for (const t of (action.triggers || []).slice(0, 10)) {
					embed.addFields({ name: clip(`${suits(t.suits)} ${clean(t.name)}`.trim(), 256), value: clip(clean(t.body) || '—', 1024) });
				}
				return embed;
			},
		});
	},
};
