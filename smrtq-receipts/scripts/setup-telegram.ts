/**
 * Telegram Bot Setup Script
 *
 * PREREQUISITES:
 * 1. Open Telegram and search for @BotFather
 * 2. Send /newbot and follow the prompts to create your bot
 * 3. Copy the bot token BotFather gives you
 * 4. Set TELEGRAM_BOT_TOKEN in your .env file
 * 5. Set your TELEGRAM_WEBHOOK_SECRET to a random string
 * 6. Deploy your app to get a public URL (e.g. via Vercel)
 *
 * USAGE:
 *   npx tsx scripts/setup-telegram.ts <your-deployed-url>
 *
 * Example:
 *   npx tsx scripts/setup-telegram.ts https://smrtq-receipts.vercel.app
 *
 * This script will:
 * - Register the webhook URL with Telegram
 * - Set the bot commands menu
 * - Display your bot's info so you can find it on Telegram
 */

const TELEGRAM_API = "https://api.telegram.org/bot";

async function main() {
  const deployedUrl = process.argv[2];

  if (!deployedUrl) {
    console.error(
      "\nUsage: npx tsx scripts/setup-telegram.ts <your-deployed-url>\n" +
        "Example: npx tsx scripts/setup-telegram.ts https://smrtq-receipts.vercel.app\n"
    );
    process.exit(1);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error(
      "\nTELEGRAM_BOT_TOKEN is not set.\n" +
        "1. Open Telegram and message @BotFather\n" +
        "2. Send /newbot and follow the prompts\n" +
        '3. Add the token to your .env file as TELEGRAM_BOT_TOKEN="..."\n'
    );
    process.exit(1);
  }

  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const webhookUrl = `${deployedUrl.replace(/\/$/, "")}/api/webhooks/telegram`;

  console.log("\n=== SMRTQ Receipt Bot — Telegram Setup ===\n");

  // 1. Get bot info
  console.log("1. Fetching bot info...");
  const meRes = await fetch(`${TELEGRAM_API}${token}/getMe`);
  const meData = await meRes.json();
  if (!meData.ok) {
    console.error("   Failed to get bot info:", meData.description);
    process.exit(1);
  }
  const bot = meData.result;
  console.log(`   Bot name: ${bot.first_name}`);
  console.log(`   Bot username: @${bot.username}`);
  console.log(`   Bot ID: ${bot.id}\n`);

  // 2. Set webhook
  console.log("2. Setting webhook...");
  console.log(`   URL: ${webhookUrl}`);

  const webhookParams: Record<string, string> = {
    url: webhookUrl,
    allowed_updates: JSON.stringify(["message"]),
    drop_pending_updates: "true",
  };
  if (webhookSecret) {
    webhookParams.secret_token = webhookSecret;
  }

  const whRes = await fetch(`${TELEGRAM_API}${token}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(webhookParams),
  });
  const whData = await whRes.json();
  if (whData.ok) {
    console.log("   Webhook set successfully!\n");
  } else {
    console.error("   Failed to set webhook:", whData.description);
    process.exit(1);
  }

  // 3. Set bot commands
  console.log("3. Setting bot commands...");
  const cmdsRes = await fetch(`${TELEGRAM_API}${token}/setMyCommands`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      commands: [
        { command: "start", description: "Show welcome message and instructions" },
        { command: "status", description: "Check receipt processing status" },
        { command: "recent", description: "Show last 5 receipts" },
      ],
    }),
  });
  const cmdsData = await cmdsRes.json();
  if (cmdsData.ok) {
    console.log("   Bot commands set!\n");
  } else {
    console.error("   Failed to set commands:", cmdsData.description);
  }

  // 4. Get chat ID instructions
  console.log("4. Getting your Chat ID...");
  console.log("   Open Telegram and send /start to @" + bot.username);
  console.log("   Then run this script again, or check the webhook logs.\n");
  console.log("   Alternatively, send a message to the bot, then visit:");
  console.log(`   ${TELEGRAM_API}${token}/getUpdates`);
  console.log('   Look for "chat":{"id": YOUR_CHAT_ID}\n');
  console.log(
    '   Add your chat ID to .env as TELEGRAM_ALLOWED_CHAT_IDS="YOUR_CHAT_ID"\n'
  );

  // 5. Verify webhook
  console.log("5. Verifying webhook info...");
  const infoRes = await fetch(`${TELEGRAM_API}${token}/getWebhookInfo`);
  const infoData = await infoRes.json();
  if (infoData.ok) {
    const info = infoData.result;
    console.log(`   URL: ${info.url}`);
    console.log(`   Has custom cert: ${info.has_custom_certificate}`);
    console.log(`   Pending updates: ${info.pending_update_count}`);
    if (info.last_error_message) {
      console.log(`   Last error: ${info.last_error_message}`);
      console.log(`   Last error date: ${new Date(info.last_error_date * 1000).toISOString()}`);
    }
  }

  console.log("\n=== Setup Complete ===\n");
  console.log(`Your bot is ready at: https://t.me/${bot.username}`);
  console.log("Send a receipt photo to start tracking expenses!\n");
  console.log("NEXT STEPS:");
  console.log("1. Open Telegram and search for @" + bot.username);
  console.log("2. Send /start to the bot");
  console.log("3. Note your Chat ID from logs or getUpdates");
  console.log('4. Add it to .env: TELEGRAM_ALLOWED_CHAT_IDS="YOUR_CHAT_ID"');
  console.log("5. Send a receipt photo — the bot will process it!\n");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
