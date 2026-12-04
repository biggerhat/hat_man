const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { pageUrl } = require('../lib/api');
const { ACCENT_COLOR } = require('../lib/constants');

module.exports = {
	name: 'help',
	aliases: [],
	description: 'Show all available commands',
	ephemeral: true,
	noQuery: true,
	slash: new SlashCommandBuilder()
		.setName('help')
		.setDescription('Show all available The Hat Man commands'),
	async execute(search, options, client) {
		const name = client?.user?.username || 'The Hat Man';
		return new EmbedBuilder()
			.setColor(ACCENT_COLOR)
			.setTitle('The Hat Man Commands')
			.setDescription([
				`The Hat Man was created by the team at [BiggerHat.Net](${pageUrl('/tos')}) and looks up info for The Other Side.`,
				'',
				'**Game Data**',
				'`/unit <name>` — A unit: stats, abilities and actions for each side',
				'`/asset <name>` — An asset and its abilities',
				'`/stratagem <name>` — A stratagem and its tactical cost',
				'`/action <name>` — An action and its triggers',
				'`/ability <name>` — An ability',
				'`/trigger <name>` — A trigger and when it happens',
				'`/rule <name>` — A special unit rule (Commander, Titan, Fireteam...)',
				'`/allegiance <name>` — An allegiance',
				'`/card <name>` — An allegiance card and its abilities',
				'',
				'**Utility**',
				'`/ping` — Check bot latency',
				'`/botstats` — Show how many servers I am in',
				'`/help` — Show this message',
				'',
				`Prefer typing in chat? Mention me instead: \`@${name} unit Dokkaebi\`.`,
			].join('\n'));
	},
};
