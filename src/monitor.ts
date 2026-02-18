import type { Telegraf } from "telegraf";
import { checkServer, type CheckResult } from "./checks.js";
import { loadConfig } from "./config.js";
import { formatDownAlert, formatRecovery } from "./format.js";
import type { ResolvedConfig, ServerConfig } from "./types.js";

export type MonitorState = {
  lastOkById: Map<string, boolean>;
  isRunning: boolean;
};

export function createMonitorState(): MonitorState {
  return {
    lastOkById: new Map(),
    isRunning: false
  };
}

export function startMonitor(bot: Telegraf, initialConfig: ResolvedConfig, state: MonitorState): () => void {
  let cfg = initialConfig;

  const tick = async () => {
    if (state.isRunning) return;
    state.isRunning = true;
    try {
      if (cfg.monitor.reloadConfigEachRun) cfg = loadConfig();
      await runOnce(bot, cfg, state);
    } catch (e) {
      console.error("[monitor] tick error:", e);
    } finally {
      state.isRunning = false;
    }
  };

  // run immediately, then schedule
  void tick();
  const handle = setInterval(tick, Math.max(5, cfg.monitor.intervalSeconds) * 1000);

  return () => clearInterval(handle);
}

export async function checkAll(cfg: ResolvedConfig): Promise<Map<string, CheckResult>> {
  const results = new Map<string, CheckResult>();
  await Promise.all(
    cfg.servers.map(async (s) => {
      const r = await checkServer(s, cfg.monitor.defaultTimeoutMs);
      results.set(s.id, r);
    })
  );
  return results;
}

async function runOnce(bot: Telegraf, cfg: ResolvedConfig, state: MonitorState): Promise<void> {
  if (!cfg.servers.length) return;
  if (!cfg.alerts.chatId) return;

  const results = await checkAll(cfg);
  for (const s of cfg.servers) {
    const r = results.get(s.id);
    if (!r) continue;
    await maybeAlert(bot, cfg, state, s, r);
  }
}

async function maybeAlert(
  bot: Telegraf,
  cfg: ResolvedConfig,
  state: MonitorState,
  server: ServerConfig,
  result: CheckResult
): Promise<void> {
  const prevOk = state.lastOkById.get(server.id);
  state.lastOkById.set(server.id, result.ok);

  // alert only on transition ok -> down (or first ever and down)
  if (!result.ok && prevOk !== false) {
    await bot.telegram.sendMessage(cfg.alerts.chatId!, formatDownAlert(server, result), {
      link_preview_options: { is_disabled: true }
    });
    return;
  }

  if (cfg.alerts.alertOnRecovery && result.ok && prevOk === false) {
    await bot.telegram.sendMessage(cfg.alerts.chatId!, formatRecovery(server, result), {
      link_preview_options: { is_disabled: true }
    });
  }
}


