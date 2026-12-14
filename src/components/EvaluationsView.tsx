import { AlertTriangle, Play, X } from 'lucide-react';
import { useState } from 'react';
import { SAMPLE_CODE_SNIPPETS } from '../data/sampleWorkspace';
import type {
  Canon,
  Evaluation,
  Finding,
  Project,
  ProjectCanon,
  ResolutionStatus,
  Rule,
  TargetType,
} from '../types/canon';
import {
  FindingResultLabel,
  formatTimestamp,
  MethodText,
  ResolutionText,
  SeverityText,
} from './StatusLabels';

interface EvaluationsViewProps {
  projects: Project[];
  canons: Canon[];
  rulesByCanon: Record<string, Rule[]>;
  projectCanons: ProjectCanon[];
  evaluations: Evaluation[];
  findingsByEval: Record<string, Finding[]>;
  selectedEvalId: string | null;
  onSelectEval: (evalId: string) => void;
  defaultRunnerProjectId?: string | null;
  openRunnerSignal?: number;
  onRunEvaluation: (input: {
    project: Project;
    target: string;
    targetType: TargetType;
    codeContent: string;
  }) => Promise<{ evaluation: Evaluation; aiWarning: string | null }>;
  onUpdateFindingResolution: (
    evaluationId: string,
    findingId: string,
    ruleCode: string,
    status: ResolutionStatus
  ) => Promise<void>;
  onOpenRule: (canonId: string, ruleId: string) => void;
}

export function EvaluationsView({
  projects,
  canons,
  rulesByCanon,
  projectCanons,
  evaluations,
  findingsByEval,
  selectedEvalId,
  onSelectEval,
  defaultRunnerProjectId,
  onRunEvaluation,
  onUpdateFindingResolution,
  onOpenRule,
}: EvaluationsViewProps) {
  const [showRunner, setShowRunner] = useState(false);
  const [runnerProjectId, setRunnerProjectId] = useState(
    defaultRunnerProjectId || projects[0]?.id || ''
  );
  const [target, setTarget] = useState(SAMPLE_CODE_SNIPPETS[0].target);
  const [targetType, setTargetType] = useState<TargetType>('Pull Request');
  const [codeContent, setCodeContent] = useState(SAMPLE_CODE_SNIPPETS[0].code);
  const [running, setRunning] = useState(false);
  const [runnerError, setRunnerError] = useState<string | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);

  const activeEval =
    evaluations.find((e) => e.id === selectedEvalId) ?? evaluations[0] ?? null;
  const activeFindings = activeEval ? findingsByEval[activeEval.id] ?? [] : [];

  const selectedRunnerProject =
    projects.find((p) => p.id === (runnerProjectId || projects[0]?.id)) ?? projects[0] ?? null;

  const resolvedRunnerRules = selectedRunnerProject
    ? projectCanons
        .filter((pc) => pc.projectId === selectedRunnerProject.id && pc.enabled)
        .flatMap((pc) =>
          (rulesByCanon[pc.canonId] ?? []).filter((r) => r.status === 'Active')
        )
    : [];

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRunnerProject || !target.trim()) return;
    setRunning(true);
    setRunnerError(null);
    setAiWarning(null);
    try {
      const res = await onRunEvaluation({
        project: selectedRunnerProject,
        target: target.trim(),
        targetType,
        codeContent,
      });
      if (res.aiWarning) {
        setAiWarning(res.aiWarning);
      }
      setShowRunner(false);
      onSelectEval(res.evaluation.id);
    } catch (err) {
      setRunnerError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-[#8B949E]">
          Inspect rule-level evidence, evaluation method, confidence scores, and finding resolutions.
        </p>
        <button
          type="button"
          onClick={() => {
            setRunnerProjectId(defaultRunnerProjectId || projects[0]?.id || '');
            setRunnerError(null);
            setShowRunner(true);
          }}
          disabled={projects.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors disabled:opacity-40 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Run Evaluation</span>
        </button>
      </div>

      {aiWarning && (
        <div className="border border-amber-500/30 bg-amber-950/20 rounded-md px-4 py-3 flex items-start gap-2.5 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiWarning}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Evaluation Runs List */}
        <div className="lg:col-span-4 border border-[#1E232E] bg-[#11141B] rounded-lg divide-y divide-[#1E232E]">
          {evaluations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7D8590]">
              No evaluations recorded yet. Run an evaluation to verify project compliance.
            </div>
          ) : (
            evaluations.map((ev) => {
              const selected = ev.id === activeEval?.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEval(ev.id)}
                  className={`w-full p-4 text-left transition-colors cursor-pointer ${
                    selected ? 'bg-[#171C27]' : 'hover:bg-[#141821]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#E6EDF3] truncate">
                      {ev.projectName || ev.projectId}
                    </span>
                    <FindingResultLabel result={ev.overallResult} />
                  </div>
                  <div className="mt-1 text-xs text-[#C9D1D9] truncate">{ev.target}</div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-[#7D8590] tabular-nums">
                    <span>
                      {ev.summary.passed}P · {ev.summary.failed}F · {ev.summary.warnings}W ·{' '}
                      {ev.summary.unableToEvaluate}U
                    </span>
                    <span>{formatTimestamp(ev.completedAt || ev.startedAt)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Evaluation Report Detail */}
        {activeEval ? (
          <div className="lg:col-span-8 space-y-6">
            <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 text-xs text-[#8B949E]">
                    <span>{activeEval.projectName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeEval.targetType || 'Pull Request'}</span>
                    {typeof activeEval.durationMs === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{activeEval.durationMs}ms</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#E6EDF3]">
                    {activeEval.target}
                  </h2>
                </div>
                <FindingResultLabel result={activeEval.overallResult} />
              </div>

              {activeEval.canonVersions && activeEval.canonVersions.length > 0 && (
                <div className="text-xs text-[#8B949E] flex flex-wrap items-center gap-2">
                  <span>Canons evaluated:</span>
                  {activeEval.canonVersions.map((cv, i) => (
                    <span key={cv} className="font-mono text-[#C9D1D9]">
                      {cv}
                      {i < activeEval.canonVersions!.length - 1 ? ' ·' : ''}
                    </span>
                  ))}
                </div>
              )}

              {/* Summary Strip */}
              <div className="grid grid-cols-5 border border-[#1E232E] bg-[#0D1016] rounded-md divide-x divide-[#1E232E] text-center">
                <div className="p-3">
                  <div className="text-[11px] text-[#7D8590]">Passed</div>
                  <div className="mt-1 font-mono text-base font-semibold text-emerald-400 tabular-nums">
                    {activeEval.summary.passed}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-[#7D8590]">Failed</div>
                  <div className="mt-1 font-mono text-base font-semibold text-red-400 tabular-nums">
                    {activeEval.summary.failed}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-[#7D8590]">Warnings</div>
                  <div className="mt-1 font-mono text-base font-semibold text-amber-400 tabular-nums">
                    {activeEval.summary.warnings}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-[#7D8590]">Not Applicable</div>
                  <div className="mt-1 font-mono text-base font-semibold text-[#8B949E] tabular-nums">
                    {activeEval.summary.notApplicable}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[11px] text-[#7D8590]">Unable</div>
                  <div className="mt-1 font-mono text-base font-semibold text-[#A6B0BD] tabular-nums">
                    {activeEval.summary.unableToEvaluate}
                  </div>
                </div>
              </div>
            </div>

            {/* Findings List */}
            <div className="border border-[#1E232E] bg-[#11141B] rounded-lg divide-y divide-[#1E232E]">
              {activeFindings.length === 0 ? (
                <div className="p-6 text-xs text-[#7D8590]">
                  No rule findings stored for this evaluation run.
                </div>
              ) : (
                activeFindings.map((f) => {
                  const owningCanon = canons.find((c) =>
                    (rulesByCanon[c.id] ?? []).some((r) => r.id === f.ruleId)
                  );
                  return (
                    <div key={f.id} className="p-5 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <FindingResultLabel result={f.result} />
                          <span aria-hidden="true" className="text-[#3C4454]">·</span>
                          <button
                            type="button"
                            onClick={() => owningCanon && onOpenRule(owningCanon.id, f.ruleId)}
                            className="font-mono text-[#D49B35] hover:underline cursor-pointer"
                          >
                            {f.ruleCode || f.ruleId}
                          </button>
                          <span className="font-mono text-[#7D8590]">v{f.ruleVersion}</span>
                          <span aria-hidden="true" className="text-[#3C4454]">·</span>
                          <SeverityText severity={f.severity} />
                          <span aria-hidden="true" className="text-[#3C4454]">·</span>
                          <MethodText method={f.evaluationMethod} />
                          {typeof f.confidence === 'number' && (
                            <>
                              <span aria-hidden="true" className="text-[#3C4454]">·</span>
                              <span className="font-mono text-[#8B949E] tabular-nums">
                                Confidence {Math.round(f.confidence * 100)}%
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <ResolutionText status={f.resolutionStatus} />
                          <select
                            value={f.resolutionStatus}
                            onChange={(e) =>
                              onUpdateFindingResolution(
                                activeEval.id,
                                f.id,
                                f.ruleCode || f.ruleId,
                                e.target.value as ResolutionStatus
                              )
                            }
                            aria-label="Finding resolution status"
                            className="px-2 py-1 bg-[#0B0D12] border border-[#232834] rounded text-[11px] text-[#C9D1D9]"
                          >
                            <option value="Open">Open</option>
                            <option value="Requires Review">Requires Review</option>
                            <option value="Accepted">Accepted Risk</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        </div>
                      </div>

                      <div className="font-medium text-[#E6EDF3] text-sm">
                        {f.ruleName || f.ruleId}
                      </div>

                      <p className="text-[#C9D1D9] leading-relaxed">{f.explanation}</p>

                      {f.evidence && (
                        <div className="bg-[#0A0C10] border border-[#1E232E] rounded p-3 font-mono text-[11px] text-[#9BA3B0] space-y-1">
                          {f.location && <div className="text-[#D49B35]">{f.location}</div>}
                          <pre className="overflow-x-auto whitespace-pre-wrap">{f.evidence}</pre>
                        </div>
                      )}

                      {f.remediation && f.result !== 'Pass' && (
                        <div className="text-[#9BA3B0]">
                          <span className="text-[#E6EDF3] font-medium">Remediation: </span>
                          {f.remediation}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 border border-[#1E232E] bg-[#11141B] rounded-lg p-10 text-center text-xs text-[#7D8590]">
            Select or execute an evaluation run to inspect compliance findings.
          </div>
        )}
      </div>

      {/* Run Evaluation Modal */}
      {showRunner && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleExecute}
            className="w-full max-w-2xl border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between shrink-0">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                Execute Standards Evaluation
              </h3>
              <button
                type="button"
                onClick={() => setShowRunner(false)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Project</label>
                  <select
                    value={selectedRunnerProject?.id ?? ''}
                    onChange={(e) => setRunnerProjectId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Target Type</label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as TargetType)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    <option value="Pull Request">Pull Request</option>
                    <option value="Commit">Commit</option>
                    <option value="Code Snippet">Code Snippet</option>
                    <option value="Repository Snapshot">Repository Snapshot</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Target Identifier</label>
                <input
                  required
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="PR #425 — src/routes/merchantExport.ts"
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>

              <div className="bg-[#0D1016] border border-[#1E232E] rounded-md p-3 flex items-center justify-between gap-3">
                <span className="text-[#8B949E]">
                  Active rules resolved for{' '}
                  <span className="text-[#E6EDF3] font-medium">
                    {selectedRunnerProject?.name}
                  </span>
                  :
                </span>
                <span className="font-mono text-[#D49B35] tabular-nums">
                  {resolvedRunnerRules.length} active rules
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-[#A6B0BD] font-medium">
                    Artifact Code / Diff Payload
                  </label>
                  <div className="flex items-center gap-2">
                    {SAMPLE_CODE_SNIPPETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setTarget(preset.target);
                          setCodeContent(preset.code);
                        }}
                        className="text-[11px] text-[#D49B35] hover:underline cursor-pointer"
                      >
                        Load: {preset.label.split('(')[0].trim()}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={codeContent}
                  onChange={(e) => setCodeContent(e.target.value)}
                  placeholder="Paste source code, route handlers, SQL queries, or PR diff..."
                  className="w-full px-3 py-2 font-mono text-[11px] bg-[#0B0D12] border border-[#232834] rounded-md text-[#C9D1D9] leading-relaxed"
                />
              </div>

              {runnerError && <p className="text-red-400">{runnerError}</p>}
            </div>

            <div className="px-5 py-3.5 border-t border-[#1E232E] flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-[#7D8590]">
                Deterministic checks execute locally; AI-assisted rules use server-side evaluation.
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRunner(false)}
                  className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={running || resolvedRunnerRules.length === 0}
                  className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white disabled:opacity-40 cursor-pointer"
                >
                  {running ? 'Evaluating...' : 'Execute Evaluation'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
