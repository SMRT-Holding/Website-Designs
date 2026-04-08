/**
 * Get your Telegram Chat ID
 *
 * USAGE:
 *   1. First, send ANY message to your bot on Telegram
 *   2. Then run: npx tsx scripts/get-chat-id.ts
 *
 * This will show your Chat ID which you need for TELEGRAM_ALLOWED_CHAT_IDS
 */

const TELEGRAM_API = "https://api.telegram.org/bot";

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("TELEGRAM_BOT_TOKEN is not set in your .env file");
    process.exit(1);
  }

  console.log("\nFetching recent messages sent to your bot...\n");

  const res = await fetch(`${TELEGRAM_API}${token}/getUpdates`);
  const data = await res.json();

  if (!data.ok) {
    console.error("Failed:", data.description);
    process.exit(1);
  }

  if (data.result.length === 0) {
    console.log("No messages found. Send a message to your bot first, then run this again.");
    process.exit(0);
  }

  const seen = new Set<number>();
  console.log("Found these chats:\n");

  for (const update of data.result) {
    const chat = update.message?.chat;
    if (chat && !seen.has(chat.id)) {
      seen.add(chat.id);
      console.log(`  Chat ID: ${chat.id}`);
      console.log(`  Name: ${chat.first_name || ""} ${chat.last_name || ""}`.trim());
      if (chat.username) console.log(`  Username: @${chat.username}`);
      console.log(`  Type: ${chat.type}`);
      console.log();
    }
  }

  console.log("Add the Chat ID(s) to your .env file:");
  console.log(`TELEGRAM_ALLOWED_CHAT_IDS="${Array.from(seen).join(",")}"\n`);
}

main().catch(console.error);
