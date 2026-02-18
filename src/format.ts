import type { CheckResult } from "./checks.js";
import type { ServerConfig } from "./types.js";

function formatWhen(d: Date): string {
  // Example (depends on OS/locale): "18.02.2026, 18:46:03 GMT+3"
  return new Intl.DateTimeFormat("ru-RU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short"
  }).format(d);
}

export function serverLabel(s: ServerConfig): string {
  const name = s.name?.trim() ? s.name.trim() : s.id;
  const target =
    s.method === "icmp"
      ? s.host
      : s.method === "tcp"
        ? `${s.host}:${s.port}`
        : s.url;
  return `${name} (${s.method}: ${target})`;
}

export function formatPingReport(servers: ServerConfig[], results: Map<string, CheckResult>): string {
  if (!servers.length) return "Серверов нет в конфиге config.yaml 😿";

  const lines: string[] = [];
  for (const s of servers) {
    const r = results.get(s.id);
    if (!r) continue;

    const icon = r.ok ? "✅" : "❌";
    const latency = typeof r.latencyMs === "number" ? ` ${Math.round(r.latencyMs)}ms` : "";
    const err = r.ok ? "" : r.error ? ` — ${r.error}` : " — недоступен";
    lines.push(`${icon} ${serverLabel(s)}${latency}${err}`);
  }

  return lines.join("\n");
}

export function formatDownAlert(server: ServerConfig, result: CheckResult): string {
  const when = formatWhen(new Date());
  const err = result.error ? `\nПричина: ${result.error}` : "";
  return `🚨 Сервер недоступен!\n${serverLabel(server)}\nВремя: ${when}${err}`;
}

export function formatRecovery(server: ServerConfig, result: CheckResult): string {
  const when = formatWhen(new Date());
  const latency = typeof result.latencyMs === "number" ? ` (${Math.round(result.latencyMs)}ms)` : "";
  return `🟢 Сервер снова в строю!\n${serverLabel(server)}${latency}\nВремя: ${when}`;
}


