#!/bin/bash
# ============================================================
# SMRTQ Receipt Genie — One-Time Bot Setup
# Run this on YOUR machine (not in the sandbox)
#
# Usage:
#   chmod +x scripts/setup-bot-now.sh
#   ./scripts/setup-bot-now.sh <YOUR_DEPLOYED_URL>
#
# Example:
#   ./scripts/setup-bot-now.sh https://smrtq-receipts.vercel.app
# ============================================================

TOKEN="7871913369:AAEsU2PH_ykEXI_8DeAM3Zl1IohUdZuSebI"
API="https://api.telegram.org/bot${TOKEN}"

# --- Color output ---
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo "========================================="
echo "  SMRTQ Receipt Genie — Bot Setup"
echo "========================================="
echo ""

# 1. Verify bot
echo -e "${YELLOW}1. Verifying bot...${NC}"
ME=$(curl -s "${API}/getMe")
BOT_OK=$(echo "$ME" | python3 -c "import sys,json; print(json.load(sys.stdin).get('ok',''))" 2>/dev/null)
if [ "$BOT_OK" != "True" ]; then
  echo -e "${RED}   Failed to connect to bot. Check token.${NC}"
  echo "   Response: $ME"
  exit 1
fi
BOT_USER=$(echo "$ME" | python3 -c "import sys,json; r=json.load(sys.stdin)['result']; print(f\"@{r['username']} ({r['first_name']})\")" 2>/dev/null)
echo -e "${GREEN}   Bot verified: ${BOT_USER}${NC}"

# 2. Set commands
echo -e "${YELLOW}2. Setting bot commands...${NC}"
CMDS='{"commands":[{"command":"start","description":"Show welcome message"},{"command":"status","description":"Check processing status"},{"command":"recent","description":"Show last 5 receipts"}]}'
CMD_RES=$(curl -s -X POST "${API}/setMyCommands" -H "Content-Type: application/json" -d "$CMDS")
echo -e "${GREEN}   Commands set!${NC}"

# 3. Set webhook (only if URL provided)
if [ -n "$1" ]; then
  WEBHOOK_URL="${1%/}/api/webhooks/telegram"
  echo -e "${YELLOW}3. Setting webhook to: ${WEBHOOK_URL}${NC}"

  WH_BODY="{\"url\":\"${WEBHOOK_URL}\",\"allowed_updates\":[\"message\"],\"drop_pending_updates\":true}"
  WH_RES=$(curl -s -X POST "${API}/setWebhook" -H "Content-Type: application/json" -d "$WH_BODY")
  WH_OK=$(echo "$WH_RES" | python3 -c "import sys,json; print(json.load(sys.stdin).get('ok',''))" 2>/dev/null)

  if [ "$WH_OK" = "True" ]; then
    echo -e "${GREEN}   Webhook set successfully!${NC}"
  else
    echo -e "${RED}   Webhook failed: $WH_RES${NC}"
  fi
else
  echo -e "${YELLOW}3. Skipping webhook (no URL provided). Run again with your deployed URL.${NC}"
fi

# 4. Get chat ID
echo -e "${YELLOW}4. Checking for messages to get your Chat ID...${NC}"
UPDATES=$(curl -s "${API}/getUpdates")
CHAT_IDS=$(echo "$UPDATES" | python3 -c "
import sys, json
data = json.load(sys.stdin)
seen = set()
for u in data.get('result', []):
    msg = u.get('message', {})
    chat = msg.get('chat', {})
    cid = chat.get('id')
    if cid and cid not in seen:
        seen.add(cid)
        name = chat.get('first_name', '') + ' ' + chat.get('last_name', '')
        print(f'  Chat ID: {cid} — {name.strip()} (@{chat.get(\"username\", \"N/A\")})')
if not seen:
    print('  No messages found yet.')
    print('  Send /start to @Receipt_genie_bot first, then run this script again.')
" 2>/dev/null)
echo "$CHAT_IDS"

echo ""
echo -e "${GREEN}=========================================${NC}"
echo -e "${GREEN}  Setup complete!${NC}"
echo -e "${GREEN}=========================================${NC}"
echo ""
echo "  Bot: https://t.me/Receipt_genie_bot"
echo ""
echo "  NEXT STEPS:"
echo "  1. Open Telegram > search @Receipt_genie_bot > send /start"
echo "  2. Run this script again to see your Chat ID"
echo "  3. Add to .env: TELEGRAM_ALLOWED_CHAT_IDS=\"<your-chat-id>\""
echo "  4. Deploy app and run: ./scripts/setup-bot-now.sh https://your-url.com"
echo "  5. Send a receipt photo to the bot!"
echo ""
