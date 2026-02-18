import net from "node:net";
import ping from "ping";
import type { ServerConfig } from "./types.js";

export type CheckResult = {
  ok: boolean;
  latencyMs?: number;
  error?: string;
  meta?: Record<string, unknown>;
};

export async function checkServer(server: ServerConfig, defaultTimeoutMs: number): Promise<CheckResult> {
  const timeoutMs = server.timeoutMs ?? defaultTimeoutMs;

  if (server.method === "icmp") {
    const started = Date.now();
    try {
      const res = await ping.promise.probe(server.host, {
        timeout: Math.max(1, Math.ceil(timeoutMs / 1000))
      });
      const latencyMs =
        typeof res.time === "number"
          ? res.time
          : typeof res.time === "string"
            ? Number(res.time)
            : Date.now() - started;
      return res.alive
        ? { ok: true, latencyMs }
        : { ok: false, latencyMs, error: res.output ? String(res.output) : "Host is not reachable" };
    } catch (e) {
      return { ok: false, latencyMs: Date.now() - started, error: toErr(e) };
    }
  }

  if (server.method === "tcp") {
    return await checkTcp(server.host, server.port, timeoutMs);
  }

  if (server.method === "http") {
    return await checkHttp(server.url, server.httpMethod ?? "GET", server.expectedStatus, timeoutMs);
  }

  return { ok: false, error: "Unknown method" };
}

async function checkTcp(host: string, port: number, timeoutMs: number): Promise<CheckResult> {
  const started = Date.now();
  return await new Promise<CheckResult>((resolve) => {
    const socket = new net.Socket();
    const done = (res: CheckResult) => {
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(res);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done({ ok: true, latencyMs: Date.now() - started }));
    socket.once("timeout", () => done({ ok: false, latencyMs: Date.now() - started, error: "TCP timeout" }));
    socket.once("error", (err) => done({ ok: false, latencyMs: Date.now() - started, error: err.message }));
    socket.connect(port, host);
  });
}

async function checkHttp(
  url: string,
  method: "GET" | "HEAD",
  expectedStatus: number[] | undefined,
  timeoutMs: number
): Promise<CheckResult> {
  const started = Date.now();
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method, signal: controller.signal, redirect: "follow" });
    const okStatuses = expectedStatus?.length ? expectedStatus : [200, 204];
    const ok = okStatuses.includes(res.status);
    return ok
      ? { ok: true, latencyMs: Date.now() - started, meta: { status: res.status } }
      : { ok: false, latencyMs: Date.now() - started, error: `HTTP ${res.status}`, meta: { status: res.status } };
  } catch (e) {
    return { ok: false, latencyMs: Date.now() - started, error: toErr(e) };
  } finally {
    clearTimeout(t);
  }
}

function toErr(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}


