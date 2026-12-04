const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl, imageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

const url = (c) => pageUrl(`/tos/allegiance-cards/${c.slug}`);

module.exports = {
	name: 'card',
	aliases: ['allegiancecard'],
	description: 'Look up an allegiance card and its abilities',
	autocompleteEndpoint: 'allegiance-cards',
	slash: new SlashCommandBuilder()
		.setName('card')
		.setDescription('Look up an allegiance card and its abilities')
		.addStringOption((opt) => opt.setName('query').setDescription('Allegiance card name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('allegiance-cards', search, {
			line: (c) => `[${c.name}](${url(c)}) · ${c.type_label}`,
			build(card) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(card.name)
					.setURL(url(card))
					.setDescription(clip(clean(card.body) || `[${card.name} page](${url(card)})`, 4096))
					.addFields({ name: 'Type', value: card.type_label, inline: true });
				const image = imageUrl(card.image_path);
				if (image) embed.setThumbnail(image);
				for (const ability of (card.abilities || []).slice(0, 10)) {
					embed.addFields({ name: clip(clean(ability.name), 256), value: clip(clean(ability.body) || '—', 1024) });
				}
				return embed;
			},
		});
	},
};
