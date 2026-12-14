import {
  ExternalLink,
  FolderGit2,
  GitBranch,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  Canon,
  EnforcementMode,
  Evaluation,
  Finding,
  Project,
  ProjectCanon,
  Rule,
} from '../types/canon';
import {
  FindingResultLabel,
  formatTimestamp,
  LifecycleText,
  MethodText,
  SeverityText,
} from './StatusLabels';

interface ProjectsViewProps {
  projects: Project[];
  selectedProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  canons: Canon[];
  rulesByCanon: Record<string, Rule[]>;
  projectCanons: ProjectCanon[];
  evaluations: Evaluation[];
  findings: Finding[];
  onCreateProject: (input: {
    name: string;
    description: string;
    repositoryUrl: string;
    defaultBranch: string;
    language: string;
    inheritWorkspaceCanons: boolean;
  }) => Promise<Project>;
  onAssignCanon: (
    projectId: string,
    canon: Canon,
    enforcementMode: EnforcementMode
  ) => Promise<void>;
  onUpdateAssignment: (
    assignmentId: string,
    updates: Partial<Pick<ProjectCanon, 'enabled' | 'enforcementMode' | 'pinnedVersion'>>
  ) => Promise<void>;
  onRemoveAssignment: (assignmentId: string) => Promise<void>;
  onOpenRule: (canonId: string, ruleId: string) => void;
  onRunEvaluationForProject: (projectId: string) => void;
  onSelectEvaluation: (evalId: string) => void;
}

export function ProjectsView({
  projects,
  selectedProjectId,
  onSelectProject,
  canons,
  rulesByCanon,
  projectCanons,
  evaluations,
  findings,
  onCreateProject,
  onAssignCanon,
  onUpdateAssignment,
  onRemoveAssignment,
  onOpenRule,
  onRunEvaluationForProject,
  onSelectEvaluation,
}: ProjectsViewProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [repositoryUrl, setRepositoryUrl] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [language, setLanguage] = useState('TypeScript');
  const [inheritWorkspaceCanons, setInheritWorkspaceCanons] = useState(true);
  const [busy, setBusy] = useState(false);

  const [assignCanonId, setAssignCanonId] = useState(canons[0]?.id ?? '');
  const [assignMode, setAssignMode] = useState<EnforcementMode>('Blocking');

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;
  const assignments = activeProject
    ? projectCanons.filter((pc) => pc.projectId === activeProject.id)
    : [];

  const assignedCanonIds = new Set(assignments.map((a) => a.canonId));
  const unassignedCanons = canons.filter((c) => !assignedCanonIds.has(c.id));

  const activeRules = assignments
    .filter((a) => a.enabled)
    .flatMap((a) => (rulesByCanon[a.canonId] ?? []).filter((r) => r.status === 'Active'));

  const projectEvaluations = activeProject
    ? evaluations.filter((e) => e.projectId === activeProject.id)
    : [];
  const latestEvaluation = projectEvaluations[0] ?? null;
  const recentProjectFindings = activeProject
    ? findings.filter(
        (f) => f.projectId === activeProject.id && (f.result === 'Fail' || f.result === 'Warning')
      )
    : [];

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const created = await onCreateProject({
        name: name.trim(),
        description: description.trim() || 'Managed software project.',
        repositoryUrl: repositoryUrl.trim(),
        defaultBranch: defaultBranch.trim() || 'main',
        language: language.trim() || 'TypeScript',
        inheritWorkspaceCanons,
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      setRepositoryUrl('');
      onSelectProject(created.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-[#8B949E]">
          Select a project to inspect assigned Canons, active rules, and compliance history.
        </p>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Project Selector List */}
        <div className="lg:col-span-4 border border-[#1E232E] bg-[#11141B] rounded-lg divide-y divide-[#1E232E]">
          {projects.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7D8590]">
              No projects registered in this workspace yet.
            </div>
          ) : (
            projects.map((p) => {
              const count = projectCanons.filter((pc) => pc.projectId === p.id && pc.enabled).length;
              const isSelected = p.id === activeProject?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectProject(p.id)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#171C27]' : 'hover:bg-[#141821]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderGit2 className="w-4 h-4 text-[#D49B35] shrink-0" />
                      <span className="text-xs font-semibold text-[#E6EDF3] truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#7D8590] tabular-nums shrink-0">
                      {count} Canons
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#8B949E] line-clamp-2">{p.description}</p>
                </button>
              );
            })
          )}
        </div>

        {/* Project Detail Overview */}
        {activeProject ? (
          <div className="lg:col-span-8 space-y-6">
            {/* Metadata & Actions */}
            <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-[#E6EDF3]">
                    {activeProject.name}
                  </h2>
                  <p className="text-xs text-[#9BA3B0] max-w-2xl leading-relaxed">
                    {activeProject.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRunEvaluationForProject(activeProject.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#D49B35] text-[#0A0C10] hover:bg-[#E0AA47] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Evaluate Project</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#1E232E] flex flex-wrap items-center gap-5 text-xs text-[#8B949E]">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <GitBranch className="w-3.5 h-3.5 text-[#7D8590]" />
                  <span>{activeProject.defaultBranch || 'main'}</span>
                </span>
                <span>{activeProject.language || 'Multi-language'}</span>
                <span>
                  {activeProject.inheritWorkspaceCanons
                    ? 'Inherits workspace standards'
                    : 'Project-specific standards only'}
                </span>
                {activeProject.repositoryUrl && (
                  <a
                    href={activeProject.repositoryUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#C9D1D9] hover:text-[#E6EDF3]"
                  >
                    <span className="truncate max-w-xs">{activeProject.repositoryUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}
              </div>
            </div>

            {/* Assigned Canons */}
            <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#E6EDF3]">
                  Assigned Canons ({assignments.length})
                </h3>
                <button
                  type="button"
                  disabled={unassignedCanons.length === 0}
                  onClick={() => {
                    setAssignCanonId(unassignedCanons[0]?.id ?? '');
                    setShowAssign(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium border border-[#282E3B] text-[#E6EDF3] hover:border-[#3A4356] rounded-md disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign Canon</span>
                </button>
              </div>
              {assignments.length === 0 ? (
                <div className="p-5 text-xs text-[#7D8590]">
                  No Canons are assigned to this project yet. Assign a Canon to enforce rules.
                </div>
              ) : (
                <div className="divide-y divide-[#1E232E]">
                  {assignments.map((pc) => {
                    const canon = canons.find((c) => c.id === pc.canonId);
                    const ruleCount = (rulesByCanon[pc.canonId] ?? []).filter(
                      (r) => r.status === 'Active'
                    ).length;
                    return (
                      <div
                        key={pc.id}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[#E6EDF3]">
                              {canon?.name || pc.canonId}
                            </span>
                            <span className="font-mono text-[#D49B35]">v{pc.pinnedVersion}</span>
                            {canon && <LifecycleText status={canon.status} />}
                          </div>
                          <div className="text-[11px] text-[#7D8590] tabular-nums">
                            {ruleCount} active rules
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <select
                            value={pc.enforcementMode || 'Blocking'}
                            onChange={(e) =>
                              onUpdateAssignment(pc.id, {
                                enforcementMode: e.target.value as EnforcementMode,
                              })
                            }
                            className="px-2 py-1 bg-[#0B0D12] border border-[#232834] rounded text-xs text-[#C9D1D9]"
                          >
                            <option value="Blocking">Blocking</option>
                            <option value="Advisory">Advisory</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => onUpdateAssignment(pc.id, { enabled: !pc.enabled })}
                            className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                              pc.enabled
                                ? 'border-emerald-500/30 text-emerald-400 bg-emerald-950/20'
                                : 'border-[#232834] text-[#7D8590]'
                            }`}
                          >
                            {pc.enabled ? 'Enabled' : 'Paused'}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveAssignment(pc.id)}
                            title="Unassign Canon"
                            className="p-1 text-[#7D8590] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Latest Evaluation & Recent Violations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#E6EDF3]">Latest Evaluation</h3>
                {!latestEvaluation ? (
                  <p className="text-xs text-[#7D8590]">No evaluation runs recorded yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <FindingResultLabel result={latestEvaluation.overallResult} />
                      <span className="font-mono text-[#7D8590] tabular-nums">
                        {formatTimestamp(latestEvaluation.completedAt || latestEvaluation.startedAt)}
                      </span>
                    </div>
                    <div className="font-medium text-[#E6EDF3]">{latestEvaluation.target}</div>
                    <div className="text-[11px] font-mono text-[#8B949E] tabular-nums">
                      {latestEvaluation.summary.passed} pass · {latestEvaluation.summary.failed} fail ·{' '}
                      {latestEvaluation.summary.warnings} warn
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectEvaluation(latestEvaluation.id)}
                      className="text-xs text-[#D49B35] hover:underline cursor-pointer"
                    >
                      Inspect full report
                    </button>
                  </div>
                )}
              </div>

              <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#E6EDF3]">
                  Recent Violations ({recentProjectFindings.length})
                </h3>
                {recentProjectFindings.length === 0 ? (
                  <p className="text-xs text-[#7D8590]">No recent failures or warnings.</p>
                ) : (
                  <div className="space-y-2.5">
                    {recentProjectFindings.slice(0, 4).map((f) => (
                      <div key={f.id} className="text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[#D49B35]">{f.ruleCode}</span>
                          <SeverityText severity={f.severity} />
                        </div>
                        <div className="text-[#C9D1D9] truncate">{f.ruleName}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Resolved Active Rules */}
            <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E232E] text-sm font-semibold text-[#E6EDF3]">
                Active Rules Enforced ({activeRules.length})
              </div>
              {activeRules.length === 0 ? (
                <div className="p-5 text-xs text-[#7D8590]">
                  Enable at least one active Canon to enforce rules on this project.
                </div>
              ) : (
                <div className="divide-y divide-[#1E232E]">
                  {activeRules.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onOpenRule(r.canonId, r.id)}
                      className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#151923] text-xs cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <span className="font-mono text-[#D49B35] w-16 shrink-0">{r.code}</span>
                        <span className="text-[#E6EDF3] truncate">{r.name}</span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <SeverityText severity={r.severity} />
                        <MethodText method={r.evaluationMethod} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 border border-[#1E232E] bg-[#11141B] rounded-lg p-10 text-center text-xs text-[#7D8590]">
            Create a project to start assigning Canons and running evaluations.
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">Register New Project</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Project Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., billing-service"
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Service responsibilities and runtime architecture..."
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Repository URL</label>
                <input
                  value={repositoryUrl}
                  onChange={(e) => setRepositoryUrl(e.target.value)}
                  placeholder="https://github.com/org/billing-service"
                  className="w-full px-3 py-2 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Default Branch</label>
                  <input
                    value={defaultBranch}
                    onChange={(e) => setDefaultBranch(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  />
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Primary Stack</label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[#C9D1D9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inheritWorkspaceCanons}
                  onChange={(e) => setInheritWorkspaceCanons(e.target.checked)}
                />
                <span>Inherit workspace-level baseline Canons</span>
              </label>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
              >
                {busy ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Canon Modal */}
      {showAssign && activeProject && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                Assign Canon to {activeProject.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Canon Standard</label>
                <select
                  value={assignCanonId}
                  onChange={(e) => setAssignCanonId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  {unassignedCanons.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (v{c.version})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Enforcement Mode</label>
                <select
                  value={assignMode}
                  onChange={(e) => setAssignMode(e.target.value as EnforcementMode)}
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  <option value="Blocking">Blocking (fails CI/PR checks)</option>
                  <option value="Advisory">Advisory (surfaces warnings only)</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const canon = canons.find((c) => c.id === assignCanonId);
                  if (!canon) return;
                  await onAssignCanon(activeProject.id, canon, assignMode);
                  setShowAssign(false);
                }}
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
              >
                Assign Canon
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
