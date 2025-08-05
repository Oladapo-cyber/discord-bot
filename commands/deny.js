import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { logToModChannel } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const submissionsPath = path.join(__dirname, '../data/submissions.json');

function loadSubmissions() {
  if (!fs.existsSync(submissionsPath)) return {};
  return JSON.parse(fs.readFileSync(submissionsPath, 'utf-8'));
}

function saveSubmissions(data) {
  fs.writeFileSync(submissionsPath, JSON.stringify(data, null, 2));
}

export default {
  data: new SlashCommandBuilder()
    .setName('deny')
    .setDescription('Deny an application.')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to deny')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for denial')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const submissions = loadSubmissions();
    const record = submissions[user.id];

    if (!record || record.status !== 'pending') {
      return interaction.reply({ content: '⚠️ No pending application found for that user.', ephemeral: true });
    }

    record.status = 'denied';
    record.reviewedBy = interaction.user.tag;
    record.reason = reason;
    record.reviewedAt = Date.now();
    saveSubmissions(submissions);

    try {
      await user.send(`❌ Your application has been denied. Reason: ${reason}`);
    } catch {
      // DMs are closed
    }

    //Used a reusable logger to keep code DRY
    await logToModChannel(
      interaction.guild,
      `❌ <@${user.id}>'s application was **denied** by ${interaction.user.tag}\n📝 Reason: ${reason}`
    );

    await interaction.reply({ content: `✅ Denied <@${user.id}>'s application.`, ephemeral: true });
  }
};
