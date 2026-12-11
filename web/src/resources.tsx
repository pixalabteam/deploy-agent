import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type Resources, api, formatBytes, parsePercent } from "./api";
import { Card, Td, Th } from "./ui";

const HISTORY_LENGTH = 60;
const POLL_MS = 10_000;

type Sample = { time: string; cpu: number; memory: number };

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const axisProps = { stroke: "var(--muted-foreground)", fontSize: 11, tickLine: false, axisLine: false } as const;

function useResources() {
  const [resources, setResources] = useState<Resources | null>(null);
  const [history, setHistory] = useState<Sample[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const next = await api<Resources>("GET", "resources");
        setResources(next);
        setError("");
        const { cpu_percent, mem_used_bytes, mem_total_bytes } = next.host;
        const sample = { time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }), cpu: cpu_percent, memory: mem_total_bytes ? (mem_used_bytes / mem_total_bytes) * 100 : 0 };
        setHistory((prev) => [...prev, sample].slice(-HISTORY_LENGTH));
      } catch (e) {
        setError((e as Error).message);
      }
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  return { resources, history, error };
}

function Meter({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">{label}</span>
        <span className="text-lg font-semibold tabular-nums">{value.toFixed(1)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${value > 85 ? "bg-destructive" : value > 65 ? "bg-warning" : "bg-primary"}`} style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function HistoryChart({ history }: { history: Sample[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={history} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <defs>
          {[["cpu", "var(--chart-1)"], ["memory", "var(--chart-2)"]].map(([key, color]) => (
            <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.35} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="time" {...axisProps} minTickGap={40} />
        <YAxis {...axisProps} domain={[0, 100]} unit="%" />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${Number(v).toFixed(1)}%`} />
        <Area type="monotone" dataKey="cpu" name="CPU" stroke="var(--chart-1)" fill="url(#fill-cpu)" strokeWidth={2} isAnimationActive={false} />
        <Area type="monotone" dataKey="memory" name="RAM" stroke="var(--chart-2)" fill="url(#fill-memory)" strokeWidth={2} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function ContainerChart({ containers }: { containers: Resources["containers"] }) {
  const data = (containers ?? []).map((c) => ({ name: c.name, cpu: parsePercent(c.cpu), memory: parsePercent(c.mem_percent) }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 36 + 40)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis type="number" {...axisProps} unit="%" />
        <YAxis type="category" dataKey="name" width={150} {...axisProps} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} formatter={(v) => `${Number(v).toFixed(1)}%`} />
        <Bar dataKey="cpu" name="CPU" fill="var(--chart-1)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
        <Bar dataKey="memory" name="RAM" fill="var(--chart-2)" radius={[0, 4, 4, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ResourcesSection() {
  const { resources, history, error } = useResources();
  if (!resources) return <p className="text-muted-foreground">{error ? `Could not load resources: ${error}` : "Loading resources…"}</p>;
  const h = resources.host;
  const memPercent = h.mem_total_bytes ? (h.mem_used_bytes / h.mem_total_bytes) * 100 : 0;
  const diskPercent = h.disk_total_bytes ? (h.disk_used_bytes / h.disk_total_bytes) * 100 : 0;
  const containers = resources.containers ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Meter label="CPU" value={h.cpu_percent} detail={`load ${h.load_1} / ${h.load_5} / ${h.load_15}`} />
        <Meter label="RAM" value={memPercent} detail={`${formatBytes(h.mem_used_bytes)} / ${formatBytes(h.mem_total_bytes)}`} />
        <Meter label="Disk /" value={diskPercent} detail={`${formatBytes(h.disk_used_bytes)} / ${formatBytes(h.disk_total_bytes)}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Host usage" action={<span className="text-xs text-muted-foreground">last {history.length} samples · 10s</span>}>
          <div className="p-3"><HistoryChart history={history} /></div>
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Network ↓ {formatBytes(h.net_rx_bytes)} ↑ {formatBytes(h.net_tx_bytes)} · Disk I/O read {formatBytes(h.disk_read_bytes)} write {formatBytes(h.disk_write_bytes)} (since boot)
          </p>
        </Card>
        <Card title="Containers (CPU / RAM)">
          <div className="p-3">{containers.length ? <ContainerChart containers={containers} /> : <p className="p-4 text-muted-foreground">No running containers.</p>}</div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Container stats" className="overflow-x-auto lg:col-span-2">
          <table className="w-full">
            <thead><tr><Th>Container</Th><Th>CPU</Th><Th>RAM</Th><Th>Net I/O</Th><Th>Block I/O</Th><Th>PIDs</Th></tr></thead>
            <tbody className="divide-y">
              {containers.map((c) => (
                <tr key={c.name}>
                  <Td className="font-mono text-xs">{c.name}</Td><Td>{c.cpu}</Td><Td>{c.memory} ({c.mem_percent})</Td><Td>{c.net_io}</Td><Td>{c.block_io}</Td><Td>{c.pids}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Docker disk">
          <table className="w-full">
            <thead><tr><Th>Type</Th><Th>Size</Th><Th>Reclaimable</Th></tr></thead>
            <tbody className="divide-y">
              {(resources.docker_disk ?? []).map((d) => (
                <tr key={d.type}><Td>{d.type}</Td><Td>{d.size}</Td><Td>{d.reclaimable}</Td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      {!!resources.errors?.length && <p className="text-xs text-warning">{resources.errors.join(" · ")}</p>}
    </div>
  );
}
