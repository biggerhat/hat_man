const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { EMBED_COLOR } = require('./constants');

const ITEMS_PER_PAGE = 10;
const COLLECTOR_TIMEOUT = 120_000;

function buildPage({ title, items, formatLine }, page) {
	const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE);
	const start = page * ITEMS_PER_PAGE;
	const pageItems = items.slice(start, start + ITEMS_PER_PAGE);
	const description = pageItems.map(formatLine).join('\n');

	return new EmbedBuilder()
		.setColor(EMBED_COLOR)
		.setTitle(title)
		.setDescription(description.slice(0, 4096))
		.setFooter({ text: `Page ${page + 1} of ${totalPages} · ${items.length} results` });
}

function buildButtons(page, totalPages) {
	return new ActionRowBuilder().addComponents(
		new ButtonBuilder()
			.setCustomId('page_prev')
			.setLabel('◄ Prev')
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(page === 0),
		new ButtonBuilder()
			.setCustomId('page_next')
			.setLabel('Next ►')
			.setStyle(ButtonStyle.Secondary)
			.setDisabled(page >= totalPages - 1),
	);
}

async function sendPaginated(target, data) {
	const totalPages = Math.ceil(data.items.length / ITEMS_PER_PAGE);
	let currentPage = 0;

	const payload = {
		embeds: [buildPage(data, currentPage)],
		components: totalPages > 1 ? [buildButtons(currentPage, totalPages)] : [],
	};

	const msg = target.editReply
		? await target.editReply(payload)
		: await target.channel.send(payload);

	if (totalPages <= 1) return;

	const collector = msg.createMessageComponentCollector({ time: COLLECTOR_TIMEOUT });

	collector.on('collect', async (i) => {
		if (i.customId === 'page_prev') currentPage = Math.max(0, currentPage - 1);
		if (i.customId === 'page_next') currentPage = Math.min(totalPages - 1, currentPage + 1);

		await i.update({
			embeds: [buildPage(data, currentPage)],
			components: [buildButtons(currentPage, totalPages)],
		});
	});

	collector.on('end', () => {
		msg.edit({ components: [] }).catch(Function.prototype);
	});
}

module.exports = { sendPaginated, ITEMS_PER_PAGE };
