# ⚔ Match Overview Discord Bot

A Discord bot that posts and maintains a **persistent Match Overview embed** — matching the S7 Notify wireframe — with current map, time remaining, next map, and top killer stats.

---

## Setup

### 1. Create a Discord Application & Bot

1. Go to [discord.com/developers/applications](https://discord.com/developers/applications) and click **New Application**.
2. Name it (e.g. *S7 Notify*), then go to **Bot → Add Bot**.
3. Under **Token**, click **Reset Token** and copy it.
4. Under **Privileged Gateway Intents**, no extra intents are needed.
5. Go to **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Send Messages`, `Embed Links`, `Manage Messages`
6. Copy the generated URL and open it to invite the bot to your server.

### 2. Configure the Bot

```bash
cp .env.example .env
```

Edit `.env`:

```
DISCORD_TOKEN=your_bot_token_here
GUILD_ID=your_server_id_here     # Right-click your server → Copy Server ID (enable Dev Mode first)
```

### 3. Install & Run

```bash
npm install
node index.js
```

---

## Commands

All commands require the **Manage Messages** permission.

| Command | Description |
|---|---|
| `/matchoverview create` | Posts a new persistent embed in the current channel. Seeds with example data if none exists. |
| `/matchoverview update [options]` | Updates any field on the existing embed in-place. |
| `/matchoverview status` | Shows current match data as an ephemeral preview (only you see it). |

### Update Options

| Option | Type | Description |
|---|---|---|
| `current_map` | string | Current map name |
| `time_remaining` | string | e.g. `1:18:42` |
| `next_map` | string | Next map name |
| `top_killer` | string | Player name |
| `kills` | integer | Kill count |
| `kdr` | number | Kill/Death ratio |
| `kpm` | number | Kills per minute |

All options are optional — only the fields you pass will be updated.

### Example

```
/matchoverview update current_map:Hurtgen Forest Warfare time_remaining:0:45:00 top_killer:Cpl. Ghost kills:61 kdr:6.1 kpm:1.8
```

---

## Data Persistence

Match state is saved to `match_data.json` in the project folder. The bot remembers the message ID of every embed per guild, so it can edit the exact same message on each update — no new messages are posted.

---

## Running 24/7

Use **PM2** to keep the bot alive:

```bash
npm install -g pm2
pm2 start index.js --name match-bot
pm2 save
pm2 startup
```
