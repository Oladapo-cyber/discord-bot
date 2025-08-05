export async function logToModChannel(guild, message) {
  const channel = await guild.channels.fetch(process.env.MOD_LOG_CHANNEL_ID).catch(() => null);
  if (channel?.isTextBased()) {
    await channel.send(message);
  }
}
