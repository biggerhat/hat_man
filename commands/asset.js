const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl, imageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

/** The text version of an asset, used only when it has no card image to show. */
function withText(embed, asset, url) {
	embed.setDescription(clip(clean(asset.body) || `[${asset.name} page](${url})`, 4096));
	embed.addFields({ name: 'Scrip', value: `${asset.scrip_cost}`, inline: true });
	if (asset.disable_count !== null && asset.disable_count !== undefined) embed.addFields({ name: 'Disable', value: `${asset.disable_count}`, inline: true });
	if (asset.scrap_count !== null && asset.scrap_count !== undefined) embed.addFields({ name: 'Scrap', value: `${asset.scrap_count}`, inline: true });
	if (asset.allegiances?.length) embed.addFields({ name: 'Allegiances', value: clip(asset.allegiances.map((a) => a.name).join(', '), 1024) });
	for (const ability of (asset.abilities || []).slice(0, 10)) {
		embed.addFields({ name: clip(clean(ability.name), 256), value: clip(clean(ability.body) || '—', 1024) });
	}
	return embed;
}

module.exports = {
	name: 'asset',
	aliases: [],
	description: 'Look up an asset',
	autocompleteEndpoint: 'assets',
	slash: new SlashCommandBuilder()
		.setName('asset')
		.setDescription('Look up an asset')
		.addStringOption((opt) => opt.setName('query').setDescription('Asset name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('assets', search, {
			line: (a) => `[${a.name}](${pageUrl(`/tos/assets/${a.slug}`)}) · ${a.scrip_cost} scrip`,
			build(asset) {
				const url = pageUrl(`/tos/assets/${asset.slug}`);
				const embed = new EmbedBuilder().setColor(EMBED_COLOR).setTitle(asset.name).setURL(url);
				const image = imageUrl(asset.image_path);
				if (image) return embed.setImage(image);
				return withText(embed, asset, url);
			},
		});
	},
};
