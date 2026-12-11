import { Fragment, useCallback, useEffect, useState } from "react";
import { type Deployment, type Overview, type ProjectView, type ServiceView, api } from "./api";
import { ResourcesSection } from "./resources";
import { Badge, Button, Card, ConfirmDialog, type MenuItem, RowActions, Td, Th } from "./ui";

const OVERVIEW_POLL_MS = 3000;
const jobTone = { running: "amber", ok: "green", error: "red", idle: "neutral" } as const;

type PendingAction = { message: string; run: () => Promise<unknown> };

function JobBanner({ deployment }: { deployment: Deployment }) {
  if (deployment.status === "idle") return null;
  const target = [deployment.project, deployment.service].filter(Boolean).join("/");
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card px-4 py-3">
      <Badge tone={jobTone[deployment.status]}>{deployment.status}</Badge>
      <div className="min-w-0">
        <p className="font-medium">{target} <span className="font-mono text-xs font-normal text-muted-foreground">{deployment.image}</span></p>
        {deployment.error && <pre className="mt-1 whitespace-pre-wrap text-xs text-destructive">{deployment.error}</pre>}
      </div>
    </div>
  );
}

function serviceMenu(project: ProjectView, service: ServiceView, busy: boolean, ask: (a: PendingAction) => void): MenuItem[] {
  const post = (path: string, extra: object = {}) => () => api("POST", path, { project: project.name, service: service.name, ...extra });
  const items: MenuItem[] = [{ label: "Re-deploy", disabled: busy, onSelect: () => ask({ message: `Re-deploy ${service.name}?`, run: post("redeploy") }) }];
  if (service.kind === "http") {
    items.push(
      { label: "Add 1 instance", disabled: busy, onSelect: () => ask({ message: `Add an instance to ${service.name}?`, run: post("scale", { count: service.count + 1 }) }) },
      { label: "Remove 1 instance", disabled: busy || service.count <= 1, destructive: true, onSelect: () => ask({ message: `Remove an instance from ${service.name}?`, run: post("scale", { count: service.count - 1 }) }) },
    );
  }
  return items;
}

function ServicesTable({ project, busy, ask }: { project: ProjectView; busy: boolean; ask: (a: PendingAction) => void }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b"><tr><Th>Service</Th><Th>Slot</Th><Th>Color</Th><Th>Container</Th><Th>Port</Th><Th>Image</Th><Th className="w-12" /></tr></thead>
        <tbody>
          {project.services.map((service) => (
            <Fragment key={service.name}>
              <tr className="border-t bg-muted/40">
                <Td className="font-medium" >
                  {service.name} <Badge tone="blue">{service.kind}</Badge>{" "}
                  {service.kind === "http" && <span className="ml-1 text-xs text-muted-foreground">{service.count} instance(s)</span>}
                </Td>
                <Td /><Td /><Td /><Td /><Td />
                <Td className="text-right"><RowActions items={serviceMenu(project, service, busy, ask)} /></Td>
              </tr>
              {service.instances.length === 0 && (
                <tr><Td className="pl-8 text-muted-foreground" >Not deployed</Td><Td /><Td /><Td /><Td /><Td /><Td /></tr>
              )}
              {service.instances.map((instance, slot) => (
                <tr key={slot} className="border-t">
                  <Td className="pl-8 text-muted-foreground">#{slot}</Td>
                  <Td />
                  <Td>{instance.color ? <Badge tone={instance.color === "blue" ? "blue" : "green"}>{instance.color}</Badge> : <Badge>not deployed</Badge>}</Td>
                  <Td className="font-mono text-xs">{instance.container_name || "—"}</Td>
                  <Td className="tabular-nums">{instance.port || "—"}</Td>
                  <Td className="max-w-md truncate font-mono text-xs" >{instance.image || "—"}</Td>
                  <Td />
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function App() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [projectName, setProjectName] = useState("");
  const [loadError, setLoadError] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const next = await api<Overview>("GET", "overview");
      setOverview(next);
      setProjectName((current) => current || next.projects[0]?.name || "");
      setLoadError("");
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, OVERVIEW_POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const busy = overview?.deployment.status === "running";
  const project = overview?.projects.find((p) => p.name === projectName);
  const runPending = async () => {
    const action = pending;
    setPending(null);
    try {
      await action?.run();
      setActionError("");
      refresh();
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">D</div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">deploy-agent</h1>
            <p className="font-mono text-xs text-muted-foreground">{overview?.version ?? "…"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select value={projectName} onChange={(e) => setProjectName(e.target.value)} className="h-8 rounded-lg border bg-card px-2">
            {overview?.projects.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select>
          <Button
            disabled={busy || !overview?.update_enabled}
            title={overview?.update_enabled ? undefined : "AGENT_UPDATE_URL is not set"}
            onClick={() => setPending({ message: "Update deploy-agent and restart?", run: () => api("POST", "update") })}
          >
            Update agent
          </Button>
        </div>
      </header>

      {loadError && <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive">Could not load status: {loadError}</p>}
      {actionError && <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive">{actionError}</p>}
      {overview && <JobBanner deployment={overview.deployment} />}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Services</h2>
        {project && <ServicesTable project={project} busy={!!busy} ask={setPending} />}
        <p className="text-xs text-muted-foreground">
          Re-deploy reuses the running image. Adding or removing an instance also updates the nginx upstream. Updating the agent verifies the checksum and restarts it (the page loses connection for a few seconds). One operation runs at a time across all projects.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Resources</h2>
        <ResourcesSection />
      </section>

      {project && (
        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-4 py-3 font-medium">Effective project config</summary>
          <pre className="overflow-auto border-t p-4 font-mono text-xs">{JSON.stringify(project.config, null, 2)}</pre>
        </details>
      )}

      {pending && <ConfirmDialog message={pending.message} onConfirm={runPending} onCancel={() => setPending(null)} />}
    </div>
  );
}
