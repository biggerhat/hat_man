const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { ACCENT_COLOR } = require('../lib/constants');

module.exports = {
	name: 'botstats',
	aliases: [],
	description: 'Show server count',
	ephemeral: true,
	noQuery: true,
	slash: new SlashCommandBuilder()
		.setName('botstats')
		.setDescription('Show bot server count'),
	async execute(search, options, client) {
		const serverCount = client.guilds.cache.size;
		return new EmbedBuilder()
			.setColor(ACCENT_COLOR)
			.setTitle('Bot Stats')
			.addFields({ name: 'Servers', value: `${serverCount}`, inline: true });
	},
};
