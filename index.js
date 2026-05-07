const { Client, GatewayIntentBits, EmbedBuilder, SlashCommandBuilder, REST, Routes, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const API_URL = 'https://svii-crcon.radicalgamingstats.com/api/get_public_info';
const REFRESH_INTERVAL = 60 * 1000;
const DATA_FILE = path.join(__dirname, 'match_data.json');

// ─── Persistence ──────────────────────────────────────────────────────────────
function loadData() {
  if (!fs.existsSync(DATA_FILE)) return {};
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return {}; }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ─── Fetch & Parse API ────────────────────────────────────────────────────────
async function fetchMatchData() {
  const res = await fetch(API_URL);
  const json = await res.json();
  const r = json.result;

  const totalSeconds = Math.floor(r.time_remaining);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const timeStr = h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;

  return {
    currentMap: r.current_map.map.pretty_name,
    nextMap: r.next_map.map.pretty_name,
    totalPlayers: `${r.player_count}/${r.max_player_count}`,
    timeRemaining: timeStr,
  };
}

// ─── Build Embed ──────────────────────────────────────────────────────────────
function buildMatchEmbed(match) {
  return new EmbedBuilder()
    .setColor(0xDC143C)
    .setTitle('SERVER LIVE STATUS')
    .addFields(
      { name: 'MAP', value: match.currentMap ?? '—', inline: false },
      { name: 'PLAYERS', value: match.totalPlayers ?? '—', inline: true },
      { name: 'REMAINING', value: match.timeRemaining ?? '—', inline: true },
      { name: 'NEXT', value: match.nextMap ?? '—', inline: false },
      { name: 'RCON', value: '[svii-stats.radicalgamingstats.com](https://svii-stats.radicalgamingstats.com/)', inline: false },
    )
    .setImage('https://media.discordapp.net/attachments/1494655797005651999/1495979365098459206/Gemini_Generated_Image_ycslhwycslhwycsl.png?ex=69fca61a&is=69fb549a&hm=61d66c8b17678994138bda895bf4fc62645a1ea75a11ed959a907c944a53b0f8&=&format=webp&quality=lossless&width=2007&height=1120')
    .setFooter({ text: 'Last updated' })
    .setTimestamp();
}

// ─── Auto Refresh ─────────────────────────────────────────────────────────────
async function refreshEmbed(client) {
  const data = loadData();

  for (const guildId of Object.keys(data)) {
    const state = data[guildId];
    if (!state.messageId || !state.channelId) continue;

    try {
      const match = await fetchMatchData();
      const channel = await client.channels.fetch(state.channelId);
      const message = await channel.messages.fetch(state.messageId);
      await message.edit({ embeds: [buildMatchEmbed(match)] });
      console.log(`[${new Date().toISOString()}] ✅ Embed refreshed for guild ${guildId}`);
    } catch (err) {
      console.error(`[${new Date().toISOString()}] ⚠️ Refresh failed for guild ${guildId}:`, err.message);
    }
  }
}

// ─── Slash Commands ───────────────────────────────────────────────────────────
const commands = [
  new SlashCommandBuilder()
    .setName('matchoverview')
    .setDescription('Manage the persistent Match Overview embed')
    .addSubcommand(sub =>
      sub.setName('create')
        .setDescription('Post a new Match Overview embed in this channel')
    )
    .addSubcommand(sub =>
      sub.setName('status')
        .setDescription('Preview current match data (only you can see it)')
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .toJSON(),
];

// ─── Client ───────────────────────────────────────────────────────────────────
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', async () => {
  console.log(`✅  Logged in as ${client.user.tag}`);

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  const route = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(client.user.id, process.env.GUILD_ID)
    : Routes.applicationCommands(client.user.id);

  await rest.put(route, { body: commands });
  console.log(`📋  Slash commands registered (${process.env.GUILD_ID ? 'guild' : 'global'})`);

  // Initial refresh then every 60 seconds
  await refreshEmbed(client);
  setInterval(() => refreshEmbed(client), REFRESH_INTERVAL);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'matchoverview') return;

  const sub = interaction.options.getSubcommand();
  const data = loadData();
  const guildId = interaction.guildId;

  if (!data[guildId]) data[guildId] = { messageId: null, channelId: null };
  const state = data[guildId];

  // ── /matchoverview create ────────────────────────────────────────────────
  if (sub === 'create') {
    await interaction.deferReply({ ephemeral: true });

    try {
      const match = await fetchMatchData();
      const embed = buildMatchEmbed(match);
      const sent = await interaction.channel.send({ embeds: [embed] });

      state.messageId = sent.id;
      state.channelId = interaction.channelId;
      saveData(data);

      await interaction.editReply({ content: '✅ Match Overview embed created! It will auto-refresh every 60 seconds.' });
    } catch (err) {
      await interaction.editReply({ content: `⚠️ Failed to fetch match data: ${err.message}` });
    }
    return;
  }

  // ── /matchoverview status ────────────────────────────────────────────────
  if (sub === 'status') {
    try {
      const match = await fetchMatchData();
      await interaction.reply({ embeds: [buildMatchEmbed(match)], ephemeral: true });
    } catch (err) {
      await interaction.reply({ content: `⚠️ Failed to fetch match data: ${err.message}`, ephemeral: true });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
