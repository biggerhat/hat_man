const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { ACCENT_COLOR } = require('../lib/constants');

module.exports = {
	name: 'ping',
	aliases: [],
	description: 'Check bot latency',
	ephemeral: true,
	noQuery: true,
	slash: new SlashCommandBuilder()
		.setName('ping')
		.setDescription('Check bot latency'),
	async execute(search, options, client) {
		const ws = client.ws.ping;
		return new EmbedBuilder()
			.setColor(ACCENT_COLOR)
			.setTitle('Pong!')
			.addFields(
				{ name: 'WebSocket', value: `${ws}ms`, inline: true },
				{ name: 'Uptime', value: `${Math.floor(client.uptime / 60_000)}m`, inline: true },
			);
	},
};
