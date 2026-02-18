import "dotenv/config";
import { Telegraf } from "telegraf";
import { loadConfig } from "./config.js";
import { formatPingReport } from "./format.js";
import { checkAll, createMonitorState, startMonitor } from "./monitor.js";
import type { ResolvedConfig } from "./types.js";

function isChatAllowed(cfg: ResolvedConfig, chatId: number | undefined): boolean {
  if (!chatId) return false;
  const allowed = cfg.bot.allowedChatIds ?? [];
  if (!allowed.length) return true;
  return allowed.includes(chatId);
}

async function tryReact(ctx: unknown, emoji: string): Promise<void> {
  const maybe = ctx as { react?: (reaction?: unknown, isBig?: boolean) => Promise<unknown> };
  if (typeof maybe.react !== "function") return;
  try {
    await maybe.react(emoji);
  } catch {
    // ignore (reactions may be disabled / unsupported / no rights)
  }
}

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error("Missing TELEGRAM_BOT_TOKEN. Put it into env var or .env file.");
    process.exit(1);
  }

  let cfg = loadConfig();
  const bot = new Telegraf(token);

  bot.start(async (ctx) => {
    cfg = cfg.monitor.reloadConfigEachRun ? loadConfig() : cfg;
    await ctx.reply(
      [
        "Приветик! Я PingBot 🐾",
        "",
        "Команды:",
        "/ping — проверить все сервера",
        "/chatid — показать ID текущего чата (чтобы настроить alerts.chatId / allowedChatIds)"
      ].join("\n")
    );
  });

  bot.command(["chatid"], async (ctx) => {
    const chatId = ctx.chat?.id;
    await ctx.reply(`Chat ID: ${chatId}`);
  });

  bot.command(["ping", "status"], async (ctx) => {
    cfg = cfg.monitor.reloadConfigEachRun ? loadConfig() : cfg;

    const chatId = ctx.chat?.id;
    if (!isChatAllowed(cfg, chatId)) return;

    await tryReact(ctx, "👀");
    const results = await checkAll(cfg);
    const allOk = cfg.servers.length > 0 && cfg.servers.every((s) => results.get(s.id)?.ok);
    await tryReact(ctx, allOk ? "✅" : "⚠️");
    await ctx.reply(formatPingReport(cfg.servers, results), {
      link_preview_options: { is_disabled: true }
    });
  });

  bot.catch((err) => {
    console.error("[telegram] error:", err);
  });

  const state = createMonitorState();
  startMonitor(bot, cfg, state);

  console.log("PingBot is running...");
  await bot.launch();

  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

void main();


