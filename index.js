require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { Client, Collection, Events, GatewayIntentBits, MessageFlags, escapeMarkdown } = require('discord.js');
const { COOLDOWN_MS } = require('./lib/constants');
const { apiSearch, ApiError } = require('./lib/api');
const { suggest } = require('./lib/autocomplete');
const { sendPaginated } = require('./lib/paginator');
const log = require('./lib/logger');

const token = process.env.DISCORD_TOKEN;
const prefix = process.env.COMMAND_PREFIX || '!';

if (!token) {
	log.error('DISCORD_TOKEN is required. Set it in .env or as an environment variable.');
	process.exit(1);
}

// Messages that @mention the bot (and DMs) always include their content, so mention commands only
// need the non-privileged GuildMessages intent. The `!` prefix needs the privileged Message Content
// intent, which Discord rarely approves for bots that have slash commands, so it stays opt-in.
const messageContent = process.env.MESSAGE_CONTENT_INTENT === 'true';

const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];
if (messageContent) intents.push(GatewayIntentBits.MessageContent);
else log.info('MESSAGE_CONTENT_INTENT is not "true"; text commands work via @mention only (no "!" prefix)');

// Never let a message the bot sends ping anyone. Replies can echo user text, and "@everyone" in a search
// term must not turn the bot into a mass-ping tool.
const client = new Client({ intents, allowedMentions: { parse: [], repliedUser: false } });

// --- Load Commands ---

const commands = new Collection();
const aliases = new Map();
const commandFiles = fs.readdirSync(path.join(__dirname, 'commands')).filter((f) => f.endsWith('.js'));

for (const file of commandFiles) {
	const cmd = require(`./commands/${file}`);
	commands.set(cmd.name, cmd);
	if (cmd.aliases) {
		for (const alias of cmd.aliases) {
			aliases.set(alias, cmd.name);
		}
	}
}

// --- Cooldowns ---

const cooldowns = new Map();

function isOnCooldown(userId) {
	const last = cooldowns.get(userId);
	if (last && Date.now() - last < COOLDOWN_MS) return true;
	cooldowns.set(userId, Date.now());
	return false;
}

// Forget finished cooldowns so the map doesn't grow with every user the bot has ever seen.
setInterval(() => {
	const now = Date.now();
	for (const [userId, last] of cooldowns) {
		if (now - last >= COOLDOWN_MS) cooldowns.delete(userId);
	}
}, 60_000).unref();

// --- Errors ---

function errorMessage(err) {
	if (err instanceof ApiError && err.rateLimited) {
		return `I'm being rate limited by BiggerHat right now. Please try again in about ${err.retryAfter || 60} seconds.`;
	}
	if (err instanceof ApiError && err.status === 0) {
		return 'BiggerHat did not answer in time. Please try again in a moment.';
	}
	return 'Something went wrong fetching that info. Please try again.';
}

// --- Response Helper ---

async function sendResult(target, result) {
	if (result === null) {
		const content = 'No results found.';
		if (target.editReply) return target.editReply({ content });
		return target.channel.send(content);
	}

	if (result.paginated) {
		return sendPaginated(target, result);
	}

	const payload = { embeds: [result] };
	if (target.editReply) return target.editReply(payload);
	return target.channel.send(payload);
}

// --- Text Commands (@mention, or prefix when Message Content is enabled) ---

/**
 * Returns the command text after the bot mention (or prefix), or null if the message isn't addressed
 * to the bot. "@The Hat Man unit Dokkaebi" -> "unit Dokkaebi".
 */
function extractCommandText(message) {
	const content = message.content.trim();
	const mention = new RegExp(`^<@!?${client.user.id}>`).exec(content);
	if (mention) return content.slice(mention[0].length).trim();
	if (messageContent && content.startsWith(prefix)) return content.slice(prefix.length).trim();
	return null;
}

client.on(Events.MessageCreate, async (message) => {
	if (message.author.bot || !client.user) return;

	const text = extractCommandText(message);
	if (text === null) return;

	if (text === '') {
		if (isOnCooldown(message.author.id)) return;
		return message.channel.send(`Hi! Use \`/help\` to see what I can do, or mention me with a command, e.g. \`@${client.user.username} unit Dokkaebi\`.`);
	}

	const args = text.split(/ +/);
	const commandName = args.shift().toLowerCase();

	const resolvedName = aliases.get(commandName) || commandName;
	const cmd = commands.get(resolvedName);
	if (!cmd) return;

	if (isOnCooldown(message.author.id)) return;

	const searchTerm = args.join(' ');

	if (!searchTerm && !cmd.noQuery) {
		return message.channel.send(`You need to supply a search term, e.g. \`@${client.user.username} ${cmd.name} <name>\`.`);
	}

	try {
		const result = await cmd.execute(searchTerm, {}, client);
		if (result === null) {
			return message.channel.send(`No results found for "**${escapeMarkdown(searchTerm).slice(0, 100)}**".`);
		}
		return sendResult(message, result);
	}
	catch (err) {
		log.error(`Error handling text command ${commandName}:`, err.message);
		return message.channel.send(errorMessage(err));
	}
});

// --- Slash Commands & Autocomplete ---

client.on(Events.InteractionCreate, async (interaction) => {
	if (interaction.isAutocomplete()) {
		const cmd = commands.get(interaction.commandName);
		if (!cmd?.autocompleteEndpoint) return;

		const query = interaction.options.getFocused();
		if (query.length < 2) return interaction.respond([]);

		try {
			// Answered from a locally cached name list, so typing doesn't spend the API's rate limit.
			const names = await suggest(query, {
				endpoint: cmd.autocompleteEndpoint,
				field: cmd.autocompleteNameField || 'name',
				params: cmd.autocompleteParams,
				fallback: apiSearch,
			});
			await interaction.respond(names.map((name) => ({ name: name.slice(0, 100), value: name.slice(0, 100) })));
		}
		catch {
			await interaction.respond([]).catch(Function.prototype);
		}

		return;
	}

	if (!interaction.isChatInputCommand()) return;

	const cmd = commands.get(interaction.commandName);
	if (!cmd) return;

	if (isOnCooldown(interaction.user.id)) {
		return interaction.reply({ content: 'Please wait a moment before using another command.', flags: MessageFlags.Ephemeral });
	}

	const search = interaction.options.getString('query') || '';
	const options = {};

	await interaction.deferReply(cmd.ephemeral ? { flags: MessageFlags.Ephemeral } : {});

	try {
		const result = await cmd.execute(search, options, client);
		await sendResult(interaction, result);
	}
	catch (err) {
		log.error(`Error handling /${interaction.commandName}:`, err.message);
		return interaction.editReply({ content: errorMessage(err) });
	}
});

// --- Ready ---

client.once(Events.ClientReady, (readyClient) => {
	log.info(`Ready! Logged in as ${readyClient.user.tag}`);
	log.info(`Serving ${readyClient.guilds.cache.size} servers`);
	log.info(`Loaded ${commands.size} commands`);
});

async function login() {
	try {
		await client.login(token);
	}
	catch (err) {
		log.error('Failed to login:', err.message);
		// Exiting here makes pm2 restart-loop and burn through Discord's daily session limit,
		// so when the limit is hit, sleep until it resets and try once more.
		const reset = /resets at (\S+)/.exec(err.message);
		if (reset) {
			const waitMs = Math.max(new Date(reset[1]).getTime() - Date.now(), 0) + 5000;
			log.warn(`Session limit reached; retrying login in ${Math.round(waitMs / 60000)} minutes`);
			setTimeout(login, waitMs);
			return;
		}
		if (/disallowed intents/i.test(err.message)) {
			// Exiting would just make pm2 restart-loop; stay idle until the config is fixed.
			log.error('Enable the Message Content intent in the developer portal, or unset MESSAGE_CONTENT_INTENT, then restart.');
			return;
		}
		process.exit(1);
	}
}

// --- Process safety ---

client.on(Events.Error, (err) => log.error('Discord client error:', err.message));

process.on('unhandledRejection', (reason) => {
	log.error('Unhandled promise rejection:', reason instanceof Error ? reason.stack || reason.message : reason);
});

// pm2 sends SIGINT/SIGTERM on restart; close the gateway connection cleanly instead of being cut off.
let shuttingDown = false;
function shutdown(signal) {
	if (shuttingDown) return;
	shuttingDown = true;
	log.info(`${signal} received; shutting down`);
	client.destroy().finally(() => process.exit(0));
	setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

login();
