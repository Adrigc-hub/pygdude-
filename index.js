const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
  MessageFlags
} = require('discord.js');

const TOKEN = process.env.PYGDUDE_TOKEN || process.env.TOKEN;
const CLIENT_ID = process.env.PYGDUDE_CLIENT_ID || process.env.CLIENT_ID;
const GUILD_ID = process.env.PYGDUDE_GUILD_ID || process.env.GUILD_ID;

if (!TOKEN || !CLIENT_ID) {
  console.error('Falta TOKEN o CLIENT_ID en las variables de entorno.');
  process.exit(1);
}

process.on('unhandledRejection', (err) => console.error('UnhandledRejection:', err));
process.on('uncaughtException', (err) => console.error('UncaughtException:', err));

const commandBuilders = [
  new SlashCommandBuilder()
    .setName('message')
    .setDescription('Make pygdude send a message')
    .addStringOption((opt) =>
      opt.setName('text').setDescription('Message content to send').setRequired(true)
    )
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('Target channel (optional, defaults to current channel)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
    .addBooleanOption((opt) =>
      opt.setName('embed').setDescription('Send inside an embed (optional)')
    ),

  // 1. Useful: Dynamic Discord Timestamp Generator
  new SlashCommandBuilder()
    .setName('timestamp')
    .setDescription('Generate a global Discord timestamp right inside Discord')
    .addIntegerOption((opt) =>
      opt.setName('minutes_from_now').setDescription('Minutes from now (use negative for past)').setRequired(false)
    )
    .addIntegerOption((opt) =>
      opt.setName('hours_from_now').setDescription('Hours from now').setRequired(false)
    )
    .addIntegerOption((opt) =>
      opt.setName('days_from_now').setDescription('Days from now').setRequired(false)
    )
    .addStringOption((opt) =>
      opt
        .setName('style')
        .setDescription('Timestamp format style')
        .addChoices(
          { name: 'Relative (e.g. in 2 hours) [:R]', value: 'R' },
          { name: 'Full Date & Time [:F]', value: 'F' },
          { name: 'Short Date & Time [:f]', value: 'f' },
          { name: 'Short Time [:t]', value: 't' },
          { name: 'Long Time [:T]', value: 'T' },
          { name: 'Short Date [:d]', value: 'd' },
          { name: 'Long Date [:D]', value: 'D' }
        )
    ),

  // 2. Useful: Quick Poll
  new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Create a quick poll with reaction voting')
    .addStringOption((opt) => opt.setName('question').setDescription('Poll question').setRequired(true))
    .addStringOption((opt) => opt.setName('option1').setDescription('First option').setRequired(true))
    .addStringOption((opt) => opt.setName('option2').setDescription('Second option').setRequired(true))
    .addStringOption((opt) => opt.setName('option3').setDescription('Third option (optional)'))
    .addStringOption((opt) => opt.setName('option4').setDescription('Fourth option (optional)')),

  // 3. Useful: Announcement Embed
  new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Post a formatted announcement embed')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((opt) => opt.setName('title').setDescription('Announcement title').setRequired(true))
    .addStringOption((opt) => opt.setName('content').setDescription('Announcement text').setRequired(true))
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('Channel to post in (optional)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    )
    .addStringOption((opt) =>
      opt
        .setName('ping')
        .setDescription('Optional mention')
        .addChoices(
          { name: 'No ping', value: 'none' },
          { name: '@here', value: 'here' },
          { name: '@everyone', value: 'everyone' }
        )
    ),

  // 4. Useful: User Info
  new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Show details about a user')
    .addUserOption((opt) => opt.setName('user').setDescription('Target user (defaults to you)')),

  // 5. Useful: Server Info
  new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Show details about this server')
];

const commandsJSON = commandBuilders.map((c) => c.toJSON());

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

client.once('clientReady', async () => {
  console.log(`pygdude logged in as ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commandsJSON });
      console.log(`Registered ${commandsJSON.length} commands in guild ${GUILD_ID}.`);
    } else {
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commandsJSON });
      console.log(`Registered ${commandsJSON.length} global commands.`);
    }
  } catch (err) {
    console.error('Error registering commands:', err);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  try {
    const cmd = interaction.commandName;

    if (cmd === 'message') {
      const text = interaction.options.getString('text');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const useEmbed = interaction.options.getBoolean('embed') || false;

      if (!targetChannel || !targetChannel.isTextBased()) {
        return interaction.reply({ content: '❌ Invalid target channel.', flags: MessageFlags.Ephemeral });
      }

      if (useEmbed) {
        const embed = new EmbedBuilder()
          .setDescription(text)
          .setColor(0x5865f2)
          .setFooter({ text: 'pygdude' });
        await targetChannel.send({ embeds: [embed] });
      } else {
        await targetChannel.send({ content: text });
      }

      return interaction.reply({
        content: `✅ Message sent in ${targetChannel}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (cmd === 'timestamp') {
      const mins = interaction.options.getInteger('minutes_from_now') || 0;
      const hrs = interaction.options.getInteger('hours_from_now') || 0;
      const days = interaction.options.getInteger('days_from_now') || 0;
      const style = interaction.options.getString('style') || 'R';

      const totalOffsetMs = (mins * 60 + hrs * 3600 + days * 86400) * 1000;
      const unixSec = Math.floor((Date.now() + totalOffsetMs) / 1000);
      const code = `<t:${unixSec}:${style}>`;

      return interaction.reply({
        content:
          `**Preview:** ${code}\n` +
          `**Copy code:** \`${code}\``,
        flags: MessageFlags.Ephemeral
      });
    }

    if (cmd === 'poll') {
      const question = interaction.options.getString('question');
      const options = [
        interaction.options.getString('option1'),
        interaction.options.getString('option2'),
        interaction.options.getString('option3'),
        interaction.options.getString('option4')
      ].filter(Boolean);

      const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];
      const description = options.map((opt, i) => `${emojis[i]} ${opt}`).join('\n\n');

      const embed = new EmbedBuilder()
        .setTitle(`📊 ${question}`)
        .setDescription(description)
        .setColor(0x57f287)
        .setFooter({ text: `Poll by ${interaction.user.username}` })
        .setTimestamp();

      const pollMsg = await interaction.reply({ embeds: [embed], withResponse: true });
      const msg = pollMsg.resource?.message;
      if (msg) {
        for (let i = 0; i < options.length; i++) {
          await msg.react(emojis[i]).catch(() => {});
        }
      }
      return;
    }

    if (cmd === 'announce') {
      const title = interaction.options.getString('title');
      const content = interaction.options.getString('content');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const ping = interaction.options.getString('ping') || 'none';

      if (!targetChannel || !targetChannel.isTextBased()) {
        return interaction.reply({ content: '❌ Invalid target channel.', flags: MessageFlags.Ephemeral });
      }

      const embed = new EmbedBuilder()
        .setTitle(`📢 ${title}`)
        .setDescription(content)
        .setColor(0xfee75c)
        .setFooter({ text: `Announced by ${interaction.user.username} • pygdude` })
        .setTimestamp();

      const pingText = ping === 'everyone' ? '@everyone' : ping === 'here' ? '@here' : undefined;
      await targetChannel.send({ content: pingText, embeds: [embed] });

      return interaction.reply({
        content: `✅ Announcement posted in ${targetChannel}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (cmd === 'userinfo') {
      const targetUser = interaction.options.getUser('user') || interaction.user;
      const member = interaction.guild
        ? await interaction.guild.members.fetch(targetUser.id).catch(() => null)
        : null;

      const createdSec = Math.floor(targetUser.createdTimestamp / 1000);
      const joinedSec = member?.joinedTimestamp ? Math.floor(member.joinedTimestamp / 1000) : null;
      const roles = member
        ? member.roles.cache
            .filter((r) => r.id !== interaction.guild.id)
            .map((r) => r.toString())
            .slice(0, 15)
            .join(', ') || 'None'
        : 'N/A';

      const embed = new EmbedBuilder()
        .setTitle(`👤 ${targetUser.username}`)
        .setThumbnail(targetUser.displayAvatarURL())
        .setColor(0x5865f2)
        .addFields(
          { name: 'ID', value: `\`${targetUser.id}\``, inline: true },
          { name: 'Bot', value: targetUser.bot ? 'Yes' : 'No', inline: true },
          { name: 'Account Created', value: `<t:${createdSec}:D> (<t:${createdSec}:R>)`, inline: false },
          {
            name: 'Joined Server',
            value: joinedSec ? `<t:${joinedSec}:D> (<t:${joinedSec}:R>)` : 'N/A',
            inline: false
          },
          { name: 'Roles', value: roles, inline: false }
        );

      return interaction.reply({ embeds: [embed] });
    }

    if (cmd === 'serverinfo') {
      if (!interaction.guild) {
        return interaction.reply({ content: '❌ Use this command inside a server.', flags: MessageFlags.Ephemeral });
      }
      const g = interaction.guild;
      const createdSec = Math.floor(g.createdTimestamp / 1000);

      const embed = new EmbedBuilder()
        .setTitle(`🏠 ${g.name}`)
        .setThumbnail(g.iconURL() || null)
        .setColor(0x2b2d31)
        .addFields(
          { name: 'Owner', value: `<@${g.ownerId}>`, inline: true },
          { name: 'Members', value: `${g.memberCount}`, inline: true },
          { name: 'Channels', value: `${g.channels.cache.size}`, inline: true },
          { name: 'Roles', value: `${g.roles.cache.size}`, inline: true },
          { name: 'Created', value: `<t:${createdSec}:D> (<t:${createdSec}:R>)`, inline: false }
        );

      return interaction.reply({ embeds: [embed] });
    }
  } catch (err) {
    console.error('Interaction error:', err);
    const payload = { content: '❌ Error executing command.', flags: MessageFlags.Ephemeral };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

client.login(TOKEN);
