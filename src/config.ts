import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import type { AppConfig, ResolvedConfig, ServerConfig } from "./types.js";

const DEFAULTS: ResolvedConfig = {
  bot: { allowedChatIds: [] },
  alerts: { chatId: null, alertOnRecovery: false },
  monitor: {
    intervalSeconds: 60,
    defaultTimeoutMs: 3000,
    reloadConfigEachRun: true
  },
  servers: []
};

export function getConfigPath(): string {
  const fromEnv = process.env.PINGBOT_CONFIG?.trim();
  if (fromEnv) return path.isAbsolute(fromEnv) ? fromEnv : path.join(process.cwd(), fromEnv);
  return path.join(process.cwd(), "config.yaml");
}

export function loadConfig(configPath = getConfigPath()): ResolvedConfig {
  const raw = fs.readFileSync(configPath, "utf8");
  const parsed = (YAML.parse(raw) ?? {}) as AppConfig;
  return resolveConfig(parsed);
}

export function resolveConfig(cfg: AppConfig): ResolvedConfig {
  const allowedChatIds = normalizeNumberArray(cfg.bot?.allowedChatIds) ?? DEFAULTS.bot.allowedChatIds;

  const chatIdRaw = cfg.alerts?.chatId ?? DEFAULTS.alerts.chatId;
  const chatId = chatIdRaw === null || chatIdRaw === undefined ? null : normalizeNumber(chatIdRaw);

  const alertOnRecovery = cfg.alerts?.alertOnRecovery ?? DEFAULTS.alerts.alertOnRecovery;

  const intervalSeconds = cfg.monitor?.intervalSeconds ?? DEFAULTS.monitor.intervalSeconds;
  const defaultTimeoutMs = cfg.monitor?.defaultTimeoutMs ?? DEFAULTS.monitor.defaultTimeoutMs;
  const reloadConfigEachRun = cfg.monitor?.reloadConfigEachRun ?? DEFAULTS.monitor.reloadConfigEachRun;

  const servers = (cfg.servers ?? DEFAULTS.servers).map(normalizeServer).filter(Boolean) as ServerConfig[];

  return {
    bot: { allowedChatIds },
    alerts: { chatId, alertOnRecovery },
    monitor: { intervalSeconds, defaultTimeoutMs, reloadConfigEachRun },
    servers
  };
}

function normalizeServer(s: unknown): ServerConfig | null {
  if (!s || typeof s !== "object") return null;
  const obj = s as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const name = typeof obj.name === "string" ? obj.name.trim() : undefined;
  const method = typeof obj.method === "string" ? obj.method : "";
  const timeoutMs = obj.timeoutMs === undefined ? undefined : normalizeNumber(obj.timeoutMs);

  if (!id) return null;

  if (method === "icmp") {
    const host = typeof obj.host === "string" ? obj.host.trim() : "";
    if (!host) return null;
    return { id, name, method: "icmp", host, timeoutMs };
  }

  if (method === "tcp") {
    const host = typeof obj.host === "string" ? obj.host.trim() : "";
    const port = normalizeNumber(obj.port);
    if (!host || !Number.isFinite(port)) return null;
    return { id, name, method: "tcp", host, port: port | 0, timeoutMs };
  }

  if (method === "http") {
    const url = typeof obj.url === "string" ? obj.url.trim() : "";
    if (!url) return null;
    const httpMethod = obj.httpMethod === "HEAD" ? "HEAD" : obj.httpMethod === "GET" ? "GET" : undefined;
    const expectedStatus = normalizeNumberArray(obj.expectedStatus);
    return { id, name, method: "http", url, httpMethod, expectedStatus, timeoutMs };
  }

  return null;
}

function normalizeNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim()) return Number(v.trim());
  return Number.NaN;
}

function normalizeNumberArray(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: number[] = [];
  for (const item of v) {
    const n = normalizeNumber(item);
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}


