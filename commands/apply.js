import { SlashCommandBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const submissionsPath = path.join(__dirname, '../data/submissions.json');

const QUESTIONS = [
  'What is your name?',
  'How old are you?',
  'Why do you want to join?',
  'Have you read the rules? (yes/no)'
];

function loadSubmissions() {
  if (!fs.existsSync(submissionsPath)) return {};
  return JSON.parse(fs.readFileSync(submissionsPath, 'utf-8'));
}

function saveSubmissions(data) {
  fs.writeFileSync(submissionsPath, JSON.stringify(data, null, 2));
}

export default {
  data: new SlashCommandBuilder()
    .setName('apply')
    .setDescription('Start an application to join the server.'),

  async execute(interaction) {
    const submissions = loadSubmissions();
    const userId = interaction.user.id;
    const now = Date.now();
    const cooldownHours = parseInt(process.env.COOLDOWN_HOURS || '168');
    const cooldownMs = cooldownHours * 60 * 60 * 1000;

    // Check cooldown
    if (submissions[userId] && now - submissions[userId].timestamp < cooldownMs) {
      const remaining = ((cooldownMs - (now - submissions[userId].timestamp)) / (1000 * 60 * 60)).toFixed(1);
      return interaction.reply({ content: `⏳ You can apply again in ${remaining} hours.`, ephemeral: true });
    }

    const appChannel = await interaction.guild.channels.fetch(process.env.APPLICATION_CHANNEL_ID);
    if (!appChannel || appChannel.type !== ChannelType.GuildText) {
      return interaction.reply({ content: '❌ Application channel not found or misconfigured.', ephemeral: true });
    }

    const thread = await appChannel.threads.create({
      name: `application-${interaction.user.username}`,
      type: ChannelType.PrivateThread,
      invitable: false
    });

    await thread.members.add(interaction.user.id);
    await interaction.reply({ content: `✅ Your application has started in ${thread}`, ephemeral: true });

    const answers = [];
    for (const question of QUESTIONS) {
      await thread.send(`<@${interaction.user.id}> ${question}`);

      const collected = await thread.awaitMessages({
        filter: m => m.author.id === interaction.user.id,
        max: 1,
        time: 5 * 60 * 1000
      });

      if (!collected.size) {
        await thread.send('⏳ Application timed out due to no response.');
        return;
      }

      answers.push(collected.first().content);
    }

    submissions[userId] = {
      username: interaction.user.tag,
      userId,
      timestamp: now,
      answers,
      status: 'pending'
    };
    saveSubmissions(submissions);

    await thread.send('✅ Thank you! Your application has been submitted. A moderator will review it.');

    // Notify mod log
    const modLog = await interaction.guild.channels.fetch(process.env.MOD_LOG_CHANNEL_ID);
    if (modLog?.isTextBased()) {
      const formatted = answers.map((a, i) => `**Q${i + 1}: ${QUESTIONS[i]}**\n${a}`).join('\n\n');
      await modLog.send({
        content: `📝 New application from <@${userId}>\n\n${formatted}`
      });
    }

    // DM user confirmation
    try {
      await interaction.user.send('✅ Your application has been submitted. We will get back to you soon.');
    } catch {
      // User DMs closed
    }
  }
};
