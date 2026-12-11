export type InstanceState = { color?: string; container_name?: string; port?: number; image?: string };
export type ServiceView = { name: string; kind: string; count: number; instances: InstanceState[] };
export type ProjectView = { name: string; config: unknown; services: ServiceView[] };
export type Deployment = { status: "idle" | "running" | "ok" | "error"; project?: string; service?: string; image?: string; error?: string };
export type Overview = { deployment: Deployment; projects: ProjectView[]; version: string; update_enabled: boolean };
export type ContainerStat = { name: string; cpu: string; memory: string; mem_percent: string; net_io: string; block_io: string; pids: string };
export type Resources = {
  host: Record<string, number>;
  containers: ContainerStat[] | null;
  docker_disk: { type: string; size: string; reclaimable: string }[] | null;
  errors?: string[];
};

// Relative on purpose: behind nginx the page lives under a prefix such as /_deploy-agent/admin/.
export async function api<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`api/${path}`, {
    method,
    headers: { "X-Admin-Request": "1", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data as T;
}

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"];
export function formatBytes(n: number): string {
  if (!n) return "0 B";
  const i = Math.min(Math.floor(Math.log(n) / Math.log(1024)), BYTE_UNITS.length - 1);
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${BYTE_UNITS[i]}`;
}

export const parsePercent = (value: string) => parseFloat(value) || 0;
