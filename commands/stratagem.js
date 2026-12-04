const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl, imageUrl } = require('../lib/api');
const { EMBED_COLOR } = require('../lib/constants');
const { lookup } = require('../lib/lookup');
const { clean, clip } = require('../lib/format');

const belongs = (s) => s.allegiance?.name || s.allegiance_type_label || null;

module.exports = {
	name: 'stratagem',
	aliases: ['strat'],
	description: 'Look up a stratagem',
	autocompleteEndpoint: 'stratagems',
	slash: new SlashCommandBuilder()
		.setName('stratagem')
		.setDescription('Look up a stratagem')
		.addStringOption((opt) => opt.setName('query').setDescription('Stratagem name to search for').setRequired(true).setAutocomplete(true)),
	async execute(search) {
		return lookup('stratagems', search, {
			line: (s) => `[${s.name}](${pageUrl(`/tos/stratagems/${s.slug}`)}) · ${s.tactical_cost} tactical${belongs(s) ? ` · ${belongs(s)}` : ''}`,
			build(stratagem) {
				const embed = new EmbedBuilder()
					.setColor(EMBED_COLOR)
					.setTitle(stratagem.name)
					.setURL(pageUrl(`/tos/stratagems/${stratagem.slug}`));
				const image = imageUrl(stratagem.image_path);
				if (image) return embed.setImage(image);
				embed.setDescription(clip(clean(stratagem.effect) || 'No effect text.', 4096))
					.addFields({ name: 'Tactical cost', value: `${stratagem.tactical_cost}`, inline: true });
				if (belongs(stratagem)) embed.addFields({ name: 'Belongs to', value: belongs(stratagem), inline: true });
				return embed;
			},
		});
	},
};
