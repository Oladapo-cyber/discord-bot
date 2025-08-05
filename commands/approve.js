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
    .setName('approve')
    .setDescription('Approve a user application')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('The user to approve')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const submissions = loadSubmissions();
    const submission = submissions[user.id];

    if (!submission || submission.status !== 'pending') {
      return interaction.reply({ content: '❌ No pending application found for that user.', ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (member) {
      await member.roles.add(process.env.ROLE_ON_APPROVAL_ID).catch(() => null);
    }

    submission.status = 'approved';
    saveSubmissions(submissions);

    try {
      await user.send('✅ Your application has been approved! You now have access to the server.');
    } catch {
      // user may have DMs off
    }

    //Used a reusable logger to keep code DRY
    await logToModChannel(
      interaction.guild,
      `✅ Application for <@${user.id}> was approved by <@${interaction.user.id}>.`
    );

    await interaction.reply({ content: `✅ Approved <@${user.id}>.`, ephemeral: true });
  }
};
