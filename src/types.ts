export type ServerMethod = "icmp" | "tcp" | "http";

export type IcmpServerConfig = {
  id: string;
  name?: string;
  method: "icmp";
  host: string;
  timeoutMs?: number;
};

export type TcpServerConfig = {
  id: string;
  name?: string;
  method: "tcp";
  host: string;
  port: number;
  timeoutMs?: number;
};

export type HttpServerConfig = {
  id: string;
  name?: string;
  method: "http";
  url: string;
  httpMethod?: "GET" | "HEAD";
  expectedStatus?: number[];
  timeoutMs?: number;
};

export type ServerConfig = IcmpServerConfig | TcpServerConfig | HttpServerConfig;

export type BotConfig = {
  allowedChatIds?: number[];
};

export type AlertsConfig = {
  chatId?: number | null;
  alertOnRecovery?: boolean;
};

export type MonitorConfig = {
  intervalSeconds?: number;
  defaultTimeoutMs?: number;
  reloadConfigEachRun?: boolean;
};

export type AppConfig = {
  bot?: BotConfig;
  alerts?: AlertsConfig;
  monitor?: MonitorConfig;
  servers?: ServerConfig[];
};

export type ResolvedConfig = {
  bot: Required<BotConfig>;
  alerts: Required<AlertsConfig>;
  monitor: Required<MonitorConfig>;
  servers: ServerConfig[];
};


