/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AgentActivity, AgentState, AutomationTask, CampaignSettings, Lead } from "@/lib/types";

type FormState = CampaignSettings & {
  loading: boolean;
  error?: string | null;
};

const defaultSettings: CampaignSettings = {
  campaignName: "Series A SaaS Pipeline Push",
  objective: "Generate qualified discovery calls with high-growth SaaS teams",
  targetIndustries: ["SaaS"],
  targetLocations: ["San Francisco", "New York", "Austin"],
  idealRoles: ["Head of Growth", "VP Marketing", "Chief Revenue Officer"],
  valueProposition:
    "increase outbound efficiency by 3x with an agentic SDR that researches, qualifies, and personalizes outreach automatically",
  tone: "friendly",
  callToAction: "Would you be open to a 20-minute strategy session next week?",
  channels: ["email", "linkedin"],
  personalizationLevel: "advanced",
  maxLeads: 25,
};

async function fetchState(): Promise<AgentState> {
  const response = await fetch("/api/agent/state", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to fetch agent state");
  }
  return (await response.json()) as AgentState;
}

async function triggerCampaign(settings: CampaignSettings): Promise<AgentState> {
  const response = await fetch("/api/agent/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });

  if (!response.ok) {
    const payload = (await response.json()) as { error?: string };
    throw new Error(payload.error ?? "Campaign failed");
  }

  return (await response.json()) as AgentState;
}

async function executeAutomationTask(taskId: string) {
  const response = await fetch("/api/automations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ taskId }),
  });

  if (!response.ok) {
    const payload = (await response.json()) as { error?: string };
    throw new Error(payload.error ?? "Automation failed");
  }
}

export function AgentDashboard() {
  const [state, setState] = useState<AgentState | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [formState, setFormState] = useState<FormState>({ ...defaultSettings, loading: false, error: null });
  const [isHydrated, setIsHydrated] = useState(false);

  const refreshState = useCallback(async () => {
    try {
      const next = await fetchState();
      setState(next);
      if (next.leads.length && !selectedLead) {
        setSelectedLead(next.leads[0]);
      }
    } catch (error) {
      console.error(error);
    }
  }, [selectedLead]);

  useEffect(() => {
    refreshState().then(() => setIsHydrated(true));
    const interval = setInterval(() => refreshState(), 10000);
    return () => clearInterval(interval);
  }, [refreshState]);

  const splitCSV = useCallback((input?: string | null) => {
    if (!input) return [];
    return input
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }, []);

  const prevOrDefault = useCallback(<K extends keyof CampaignSettings>(key: K) => {
    return formState[key] ?? defaultSettings[key];
  }, [formState]);

  const onSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setFormState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const formData = new FormData(event.currentTarget);

        const channels = Array.from(formData.getAll("channels")) as CampaignSettings["channels"];
        const maxLeadsInput = Number(formData.get("maxLeads"));
        const maxLeads =
          Number.isFinite(maxLeadsInput) && maxLeadsInput > 0 ? maxLeadsInput : prevOrDefault("maxLeads");

        const settings: CampaignSettings = {
          campaignName: (formData.get("campaignName") as string) || prevOrDefault("campaignName"),
          objective: (formData.get("objective") as string) || prevOrDefault("objective"),
          targetIndustries: splitCSV(formData.get("targetIndustries") as string),
          targetLocations: splitCSV(formData.get("targetLocations") as string),
          idealRoles: splitCSV(formData.get("idealRoles") as string),
          valueProposition: (formData.get("valueProposition") as string) || prevOrDefault("valueProposition"),
          tone: (formData.get("tone") as CampaignSettings["tone"]) || prevOrDefault("tone"),
          callToAction: (formData.get("callToAction") as string) || prevOrDefault("callToAction"),
          channels: channels.length ? channels : prevOrDefault("channels"),
          personalizationLevel:
            (formData.get("personalizationLevel") as CampaignSettings["personalizationLevel"]) ||
            prevOrDefault("personalizationLevel"),
          maxLeads,
        };

        const nextState = await triggerCampaign(settings);
        setState(nextState);
        setFormState({ ...settings, loading: false, error: null });
        if (nextState.leads.length) {
          setSelectedLead(nextState.leads[0]);
        }
      } catch (error) {
        console.error(error);
        setFormState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Unexpected failure",
        }));
      }
    },
    [prevOrDefault, setState, splitCSV],
  );

  const leads = state?.leads ?? [];
  const activities = state?.activities ?? [];
  const automations = state?.automations ?? [];

  const sortedLeads = useMemo(() => {
    return leads
      .slice()
      .sort((a, b) => b.score - a.score)
      .slice(0, formState.maxLeads);
  }, [leads, formState.maxLeads]);

  const onSelectLead = useCallback(
    (lead: Lead) => {
      setSelectedLead(lead);
    },
    [setSelectedLead],
  );

  const onExecuteAutomation = useCallback(
    async (task: AutomationTask) => {
      try {
        await executeAutomationTask(task.id);
        await refreshState();
      } catch (error) {
        console.error(error);
      }
    },
    [refreshState],
  );

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="space-y-4 text-center">
          <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Loading Agent</p>
          <p className="text-2xl font-semibold">Preparing lead intelligence workspace…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-slate-800 pb-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">Agentic Revenue Lab</p>
            <h1 className="text-3xl font-semibold text-white md:text-4xl">Lead Generation Command Center</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Spin up an autonomous SDR workflow that sources prospects, qualifies them in real time, crafts bespoke
              outreach, and automates multi-channel delivery.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-right text-xs">
            <p className="font-medium text-slate-200">Last Synced</p>
            <p className="text-slate-400">{state?.lastSyncedAt ? new Date(state.lastSyncedAt).toLocaleString() : "—"}</p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <section className="space-y-6">
            <CampaignConfigurator formState={formState} onSubmit={onSubmit} />
            <ActivityFeed activities={activities} />
          </section>

          <section className="space-y-6">
            <LeadDesk leads={sortedLeads} selectedLead={selectedLead} onSelectLead={onSelectLead} />
            {selectedLead ? <LeadDetail lead={selectedLead} formState={formState} /> : null}
            <AutomationQueue automations={automations} onExecute={onExecuteAutomation} />
          </section>
        </div>
      </div>
    </div>
  );
}

type CampaignConfiguratorProps = {
  formState: FormState;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
};

function CampaignConfigurator({ formState, onSubmit }: CampaignConfiguratorProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Campaign Blueprint</h2>
          <p className="text-xs text-slate-400">Define the ICP, tone, and activation strategy for the agent.</p>
        </div>
        <span className="rounded-full border border-lime-400/20 bg-lime-400/10 px-3 py-1 text-xs font-semibold text-lime-300">
          Autonomous
        </span>
      </div>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 text-sm">
        <FormField label="Campaign Name" name="campaignName" defaultValue={formState.campaignName} />
        <FormField
          label="Objective"
          name="objective"
          defaultValue={formState.objective}
          hint="What should the agent optimize for?"
        />
        <FormField
          label="Target Industries"
          name="targetIndustries"
          defaultValue={formState.targetIndustries.join(", ")}
          hint="Comma separated list"
        />
        <FormField
          label="Target Locations"
          name="targetLocations"
          defaultValue={formState.targetLocations.join(", ")}
          hint="Comma separated list"
        />
        <FormField
          label="Decision-Maker Roles"
          name="idealRoles"
          defaultValue={formState.idealRoles.join(", ")}
          hint="Comma separated list"
        />
        <FormField
          label="Value Proposition"
          name="valueProposition"
          defaultValue={formState.valueProposition}
          textarea
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Tone" name="tone" defaultValue={formState.tone}>
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="direct">Direct</option>
            <option value="enthusiastic">Enthusiastic</option>
          </SelectField>
          <SelectField label="Personalization Level" name="personalizationLevel" defaultValue={formState.personalizationLevel}>
            <option value="light">Light</option>
            <option value="medium">Medium</option>
            <option value="advanced">Advanced</option>
          </SelectField>
        </div>
        <FormField label="Call To Action" name="callToAction" defaultValue={formState.callToAction} />
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Channels</span>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {["email", "linkedin", "twitter"].map((channel) => {
              const label = channel.charAt(0).toUpperCase() + channel.slice(1);
              const checked = formState.channels.includes(channel as CampaignSettings["channels"][number]);
              return (
                <label
                  key={channel}
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1.5 hover:border-slate-500"
                >
                  <input
                    name="channels"
                    type="checkbox"
                    value={channel}
                    defaultChecked={checked}
                    className="accent-lime-400"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>
        <FormField
          label="Maximum Leads Per Run"
          name="maxLeads"
          defaultValue={formState.maxLeads.toString()}
          type="number"
          min={5}
          max={100}
        />
        {formState.error ? <p className="text-xs text-rose-400">{formState.error}</p> : null}
        <button
          type="submit"
          disabled={formState.loading}
          className="w-full rounded-lg bg-lime-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-lime-300 disabled:opacity-70"
        >
          {formState.loading ? "Running Autonomous Sequence…" : "Deploy Campaign"}
        </button>
      </form>
    </section>
  );
}

type FormFieldProps = {
  label: string;
  name: string;
  defaultValue?: string;
  hint?: string;
  textarea?: boolean;
  type?: string;
  min?: number;
  max?: number;
};

function FormField({ label, name, defaultValue, hint, textarea, type = "text", min, max }: FormFieldProps) {
  return (
    <label className="block text-xs">
      <span className="font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</span>
      {textarea ? (
        <textarea
          name={name}
          defaultValue={defaultValue}
          className="mt-2 h-24 w-full rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-mono text-sm text-slate-100 outline-none ring-lime-400/70 transition focus:ring"
        />
      ) : (
        <input
          name={name}
          defaultValue={defaultValue}
          type={type}
          min={min}
          max={max}
          className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-mono text-sm text-slate-100 outline-none ring-lime-400/70 transition focus:ring"
        />
      )}
      {hint ? <span className="mt-1 block text-[10px] uppercase tracking-[0.25em] text-slate-500">{hint}</span> : null}
    </label>
  );
}

type SelectFieldProps = {
  label: string;
  name: string;
  defaultValue: string;
  children: React.ReactNode;
};

function SelectField({ label, name, defaultValue, children }: SelectFieldProps) {
  return (
    <label className="block text-xs">
      <span className="font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue}
        className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-sm text-slate-100 outline-none ring-lime-400/70 transition focus:ring"
      >
        {children}
      </select>
    </label>
  );
}

type LeadDeskProps = {
  leads: Lead[];
  selectedLead: Lead | null;
  onSelectLead: (lead: Lead) => void;
};

function LeadDesk({ leads, selectedLead, onSelectLead }: LeadDeskProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg shadow-slate-950/40">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Qualified Leads</h2>
          <p className="text-xs text-slate-400">Ranked by fit score with real-time enrichment and scoring.</p>
        </div>
        <span className="text-xs text-slate-400">{leads.length} leads</span>
      </div>

      <div className="mt-4 space-y-2">
        {leads.length === 0 ? (
          <EmptyState message="Run the agent to populate your pipeline." />
        ) : (
          leads.map((lead) => {
            const isSelected = selectedLead?.id === lead.id;
            return (
              <button
                key={lead.id}
                onClick={() => onSelectLead(lead)}
                className={`w-full rounded-lg border px-4 py-3 text-left transition ${
                  isSelected
                    ? "border-lime-400/80 bg-lime-400/10"
                    : "border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:bg-slate-900"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">{lead.fullName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono ${
                      lead.score >= 80
                        ? "bg-lime-400/20 text-lime-200"
                        : lead.score >= 60
                          ? "bg-amber-400/20 text-amber-200"
                          : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {lead.score}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {lead.title} · {lead.company} · {lead.industry}
                </div>
                <div className="mt-1 text-[11px] uppercase tracking-[0.3em] text-slate-500">{lead.source}</div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

type LeadDetailProps = {
  lead: Lead;
  formState: FormState;
};

function LeadDetail({ lead, formState }: LeadDetailProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-slate-950/40">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold text-white">{lead.fullName}</h3>
          <p className="text-sm text-slate-300">
            {lead.title} · {lead.company}
          </p>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
            {lead.industry} · {lead.location}
          </p>
        </div>
        <span className="rounded-lg bg-lime-400/10 px-3 py-1 text-xs font-semibold text-lime-200">Score {lead.score}</span>
      </div>

      <div className="mt-4 grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
        <InfoBlock label="Signals" value={lead.signals.join(" · ")} />
        <InfoBlock label="Fit Highlights" value={lead.fitReasoning.join(" · ") || "Needs manual review"} />
        <InfoBlock label="Status" value={lead.status} />
        <InfoBlock label="Contact" value={lead.email ?? "No email on record"} />
        <InfoBlock label="Last Contacted" value={lead.lastContactedAt ? new Date(lead.lastContactedAt).toLocaleString() : "Not yet"} />
      </div>

      <div className="mt-6 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-white">Personalized Outreach</h4>
          <span className="text-[10px] uppercase tracking-[0.3em] text-slate-500">{formState.tone} tone</span>
        </div>
        <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-slate-200">{lead.messagePreview ?? "—"}</pre>
      </div>
    </section>
  );
}

type InfoBlockProps = {
  label: string;
  value: string;
};

function InfoBlock({ label, value }: InfoBlockProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
      <p className="text-[10px] uppercase tracking-[0.3em] text-slate-500">{label}</p>
      <p className="mt-1 text-xs text-slate-200">{value || "—"}</p>
    </div>
  );
}

type ActivityFeedProps = {
  activities: AgentActivity[];
};

function ActivityFeed({ activities }: ActivityFeedProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg shadow-slate-950/40">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Agent Activity</h2>
        <span className="text-xs text-slate-500">Live stream</span>
      </div>

      <div className="mt-4 space-y-4 text-xs">
        {activities.length === 0 ? (
          <EmptyState message="No agent activity yet. Deploy a campaign to kick off automation." />
        ) : (
          activities.slice(0, 20).map((activity) => (
            <div key={activity.id} className="relative border-l border-slate-800 pl-4">
              <span className="absolute -left-[6px] top-1 h-2.5 w-2.5 rounded-full bg-lime-400" />
              <p className="text-slate-300">{activity.summary}</p>
              <p className="text-[10px] uppercase tracking-[0.4em] text-slate-500">
                {new Date(activity.timestamp).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

type AutomationQueueProps = {
  automations: AutomationTask[];
  onExecute: (task: AutomationTask) => Promise<void>;
};

function AutomationQueue({ automations, onExecute }: AutomationQueueProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 shadow-lg shadow-slate-950/40">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Automation Queue</h2>
        <span className="text-xs text-slate-500">{automations.length} tasks</span>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        {automations.length === 0 ? (
          <EmptyState message="No scheduled sends. Launch a campaign to populate the queue." />
        ) : (
          automations.slice(0, 25).map((task) => (
            <div
              key={task.id}
              className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 transition hover:border-slate-500"
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-200">
                  {task.channel.toUpperCase()} · {task.leadId}
                </p>
                <StatusBadge status={task.status} />
              </div>
              <p className="mt-1 text-slate-400">
                Scheduled for {new Date(task.scheduledFor).toLocaleString("en-US", { hour12: true })}
              </p>
              <p className="mt-1 line-clamp-2 text-slate-300">{task.message}</p>
              <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                <span>Automation #{task.id.slice(-6)}</span>
                {task.status === "queued" ? (
                  <button
                    onClick={() => onExecute(task)}
                    className="rounded-md bg-lime-400/20 px-3 py-1 font-semibold text-lime-200 hover:bg-lime-400/30"
                  >
                    Send now
                  </button>
                ) : (
                  <span>
                    {task.executedAt
                      ? `Sent ${new Date(task.executedAt).toLocaleTimeString()}`
                      : task.failureReason ?? "—"}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function StatusBadge({ status }: { status: AutomationTask["status"] }) {
  const variant =
    status === "sent" ? "bg-lime-400/20 text-lime-200" : status === "failed" ? "bg-rose-400/20 text-rose-200" : "bg-slate-800 text-slate-300";
  return <span className={`rounded-full px-2 py-0.5 font-semibold ${variant}`}>{status}</span>;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center text-xs text-slate-500">
      {message}
    </div>
  );
}
