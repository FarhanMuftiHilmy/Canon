import { ArrowLeft, CheckCircle2, Edit3, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadRuleVersions } from '../services/canonStore';
import type {
  Canon,
  Finding,
  Project,
  ProjectCanon,
  Rule,
  RuleVersion,
} from '../types/canon';
import {
  FindingResultLabel,
  formatTimestamp,
  LifecycleText,
  MethodText,
  SeverityText,
} from './StatusLabels';

interface RuleDetailViewProps {
  workspaceId: string;
  canon: Canon;
  rule: Rule;
  projects: Project[];
  projectCanons: ProjectCanon[];
  findings: Finding[];
  onBackToEditor: () => void;
  onSelectEvaluation: (evalId: string) => void;
}

export function RuleDetailView({
  workspaceId,
  canon,
  rule,
  projects,
  projectCanons,
  findings,
  onBackToEditor,
  onSelectEvaluation,
}: RuleDetailViewProps) {
  const [versions, setVersions] = useState<RuleVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingVersions(true);
    loadRuleVersions(workspaceId, canon.id, rule.id)
      .then((list) => {
        if (active) setVersions(list);
      })
      .finally(() => {
        if (active) setLoadingVersions(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId, canon.id, rule.id, rule.version]);

  const assignedProjects = projectCanons
    .filter((pc) => pc.canonId === canon.id && pc.enabled)
    .map((pc) => ({
      assignment: pc,
      project: projects.find((p) => p.id === pc.projectId),
    }))
    .filter((x) => Boolean(x.project));

  const ruleFindings = findings.filter((f) => f.ruleId === rule.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToEditor}
          className="inline-flex items-center gap-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Canon Editor</span>
        </button>

        <button
          type="button"
          onClick={onBackToEditor}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit Rule</span>
        </button>
      </div>

      {/* Specification Header */}
      <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#8B949E]">
          <span className="font-mono text-[#D49B35]">{rule.code}</span>
          <span aria-hidden="true">·</span>
          <span>{canon.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">v{rule.version}</span>
          <span aria-hidden="true">·</span>
          <LifecycleText status={rule.status} />
          <span aria-hidden="true">·</span>
          <SeverityText severity={rule.severity} />
          <span aria-hidden="true">·</span>
          <MethodText method={rule.evaluationMethod} />
          <span aria-hidden="true">·</span>
          <span>Scope: {rule.scope}</span>
        </div>

        <h1 className="font-display text-xl font-semibold text-[#E6EDF3]">{rule.name}</h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#1E232E]">
          <div>
            <h2 className="text-xs font-medium text-[#8B949E] mb-1.5">Specification</h2>
            <p className="text-sm text-[#C9D1D9] leading-relaxed">{rule.description}</p>
          </div>
          <div>
            <h2 className="text-xs font-medium text-[#8B949E] mb-1.5">Rationale</h2>
            <p className="text-sm text-[#9BA3B0] leading-relaxed">{rule.rationale}</p>
          </div>
        </div>

        {rule.criteria && rule.criteria.length > 0 && (
          <div className="pt-4 border-t border-[#1E232E] space-y-2">
            <h2 className="text-xs font-medium text-[#8B949E]">Compliance Criteria</h2>
            <ul className="space-y-1.5">
              {rule.criteria.map((c, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-[#C9D1D9]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Compliant vs Non-Compliant Examples */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-2">
          <div className="text-xs font-medium text-emerald-400">Compliant Behavior</div>
          <pre className="p-3 bg-[#0A0C10] border border-[#1E232E] rounded font-mono text-[11px] text-[#C9D1D9] overflow-x-auto leading-relaxed whitespace-pre-wrap">
            {rule.compliantExample || 'No compliant example documented yet.'}
          </pre>
        </div>
        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-2">
          <div className="text-xs font-medium text-red-400">Non-Compliant Behavior</div>
          <pre className="p-3 bg-[#0A0C10] border border-[#1E232E] rounded font-mono text-[11px] text-[#9BA3B0] overflow-x-auto leading-relaxed whitespace-pre-wrap">
            {rule.nonCompliantExample || 'No non-compliant example documented yet.'}
          </pre>
        </div>
      </div>

      {/* Assigned Projects + Version History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] text-sm font-semibold text-[#E6EDF3]">
            Assigned Projects ({assignedProjects.length})
          </div>
          {assignedProjects.length === 0 ? (
            <div className="p-5 text-xs text-[#7D8590]">
              This rule&apos;s Canon is not currently enabled on any project.
            </div>
          ) : (
            <div className="divide-y divide-[#1E232E]">
              {assignedProjects.map(({ assignment, project }) => (
                <div key={assignment.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-[#E6EDF3]">{project?.name}</div>
                    <div className="text-[11px] text-[#7D8590] font-mono">
                      Pinned v{assignment.pinnedVersion}
                    </div>
                  </div>
                  <span className="text-xs text-[#A6B0BD]">
                    {assignment.enforcementMode || 'Blocking'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center gap-2 text-sm font-semibold text-[#E6EDF3]">
            <History className="w-4 h-4 text-[#D49B35]" />
            <span>Version History</span>
          </div>
          {loadingVersions ? (
            <div className="p-5 text-xs text-[#7D8590]">Loading version snapshots...</div>
          ) : versions.length === 0 ? (
            <div className="p-5 text-xs text-[#7D8590]">No historical snapshots recorded.</div>
          ) : (
            <div className="divide-y divide-[#1E232E]">
              {versions.map((ver) => (
                <div key={ver.id} className="px-5 py-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#D49B35]">v{ver.version}</span>
                      <span aria-hidden="true" className="text-[#3C4454]">·</span>
                      <LifecycleText status={ver.status} />
                      <span aria-hidden="true" className="text-[#3C4454]">·</span>
                      <span className="text-[#8B949E]">{ver.authorName || 'Engineer'}</span>
                    </div>
                    <span className="font-mono text-[#7D8590] tabular-nums">
                      {formatTimestamp(ver.createdAt)}
                    </span>
                  </div>
                  <p className="text-[#C9D1D9]">{ver.changeSummary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Findings History for this Rule */}
      <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1E232E] text-sm font-semibold text-[#E6EDF3]">
          Evaluation History & Findings ({ruleFindings.length})
        </div>
        {ruleFindings.length === 0 ? (
          <div className="p-5 text-xs text-[#7D8590]">
            No evaluations have tested this rule yet.
          </div>
        ) : (
          <div className="divide-y divide-[#1E232E]">
            {ruleFindings.map((f) => (
              <div
                key={f.id}
                className="px-5 py-3.5 flex items-start justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <FindingResultLabel result={f.result} />
                    <span aria-hidden="true" className="text-[#3C4454]">·</span>
                    <span className="font-mono text-[#7D8590]">v{f.ruleVersion}</span>
                    {f.location && (
                      <>
                        <span aria-hidden="true" className="text-[#3C4454]">·</span>
                        <span className="font-mono text-[#7D8590] truncate">{f.location}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[#C9D1D9]">{f.explanation}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEvaluation(f.evaluationId)}
                  className="text-xs text-[#A6B0BD] hover:text-[#E6EDF3] underline underline-offset-4 shrink-0 cursor-pointer"
                >
                  Open Report
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
