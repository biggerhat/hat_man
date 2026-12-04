const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl, imageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

const url = (a) => pageUrl(`/tos/allegiances/${a.slug}`);

module.exports = {
	name: 'allegiance',
	aliases: [],
	description: 'Look up an allegiance',
	autocompleteEndpoint: 'allegiances',
	slash: new SlashCommandBuilder()
		.setName('allegiance')
		.setDescription('Look up an allegiance')
		.addStringOption((opt) => opt.setName('query').setDescription('Allegiance name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('allegiances', search, {
			line: (a) => `[${a.name}](${url(a)}) · ${a.type_label}`,
			build(allegiance) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(allegiance.name)
					.setURL(url(allegiance))
					.setDescription(clip(clean(allegiance.description) || `[${allegiance.name} page](${url(allegiance)})`, 4096))
					.addFields({ name: 'Type', value: allegiance.type_label, inline: true });
				if (allegiance.is_syndicate) embed.addFields({ name: 'Syndicate', value: 'Yes', inline: true });
				const logo = imageUrl(allegiance.logo_path);
				if (logo) embed.setThumbnail(logo);
				return embed;
			},
		});
	},
};
