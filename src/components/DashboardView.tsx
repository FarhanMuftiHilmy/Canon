import { ArrowUpRight, Play } from 'lucide-react';
import type {
  AppRoute,
  AuditEvent,
  Canon,
  Evaluation,
  Finding,
  Project,
  Rule,
} from '../types/canon';
import {
  FindingResultLabel,
  formatTimestamp,
  MethodText,
  ResolutionText,
  SeverityText,
} from './StatusLabels';

interface DashboardViewProps {
  projects: Project[];
  canons: Canon[];
  rules: Rule[];
  evaluations: Evaluation[];
  findings: Finding[];
  auditEvents: AuditEvent[];
  onNavigate: (route: AppRoute) => void;
  onSelectEvaluation: (evalId: string) => void;
  onSelectRule: (canonId: string, ruleId: string) => void;
  onSelectProject: (projectId: string) => void;
}

export function DashboardView({
  projects,
  canons,
  rules,
  evaluations,
  findings,
  auditEvents,
  onNavigate,
  onSelectEvaluation,
  onSelectRule,
  onSelectProject,
}: DashboardViewProps) {
  const activeCanons = canons.filter((c) => c.status === 'Active');
  const activeRules = rules.filter((r) => r.status === 'Active');
  const criticalHighOpen = findings.filter(
    (f) =>
      (f.result === 'Fail' || f.result === 'Warning') &&
      (f.severity === 'Critical' || f.severity === 'High') &&
      f.resolutionStatus !== 'Resolved'
  );

  // Build real compliance trend from workspace evaluations (oldest -> newest)
  const orderedEvals = [...evaluations].reverse();
  const trendPoints =
    orderedEvals.length > 0
      ? orderedEvals.map((ev, idx) => {
          const total = Math.max(1, ev.summary.totalRules);
          const rate = Math.round((ev.summary.passed / total) * 100);
          return {
            id: ev.id,
            label: ev.projectName || `Run ${idx + 1}`,
            target: ev.target,
            rate,
            passed: ev.summary.passed,
            total: ev.summary.totalRules,
          };
        })
      : [{ id: 'empty', label: 'No runs', target: 'Run an evaluation', rate: 0, passed: 0, total: 0 }];

  const methodCounts = {
    Deterministic: activeRules.filter((r) => r.evaluationMethod === 'Deterministic').length,
    'AI-Assisted': activeRules.filter((r) => r.evaluationMethod === 'AI-Assisted').length,
    Hybrid: activeRules.filter((r) => r.evaluationMethod === 'Hybrid').length,
    'Manual Review': activeRules.filter((r) => r.evaluationMethod === 'Manual Review').length,
  };

  return (
    <div className="space-y-8">
      {/* Top Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#1E232E] bg-[#11141B] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#1E232E]">
        <div className="p-5">
          <div className="text-xs text-[#8B949E]">Total Projects</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-2xl font-semibold text-[#E6EDF3] tabular-nums">
              {projects.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs text-[#8B949E] hover:text-[#E6EDF3] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#8B949E]">Active Canons</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-2xl font-semibold text-[#E6EDF3] tabular-nums">
              {activeCanons.length}
            </span>
            <span className="text-xs text-[#7D8590] tabular-nums">
              {canons.length} total
            </span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#8B949E]">Active Rules</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-2xl font-semibold text-[#E6EDF3] tabular-nums">
              {activeRules.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="text-xs text-[#8B949E] hover:text-[#E6EDF3] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Edit</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-[#8B949E]">Critical & High Open Findings</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`font-display text-2xl font-semibold tabular-nums ${
                criticalHighOpen.length > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {criticalHighOpen.length}
            </span>
            <span className="text-xs text-[#7D8590]">
              {criticalHighOpen.length > 0 ? 'Requires action' : 'Nominal'}
            </span>
          </div>
        </div>
      </section>

      {/* Compliance Trend + Evaluation Method Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#E6EDF3]">
                Evaluation Compliance Trend
              </h2>
              <p className="text-xs text-[#7D8590] mt-0.5">
                Pass ratio across recorded verification runs (missing evidence is never counted as a pass)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('evaluations')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#282E3B] bg-[#161B24] hover:border-[#3A4356] text-[#E6EDF3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3 text-[#D49B35]" />
              <span>Run Evaluation</span>
            </button>
          </div>

          <div className="pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {trendPoints.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => pt.id !== 'empty' && onSelectEvaluation(pt.id)}
                  className="text-left p-3.5 border border-[#1E232E] bg-[#0D1016] hover:border-[#2E3545] rounded-md transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#E6EDF3] truncate">{pt.label}</span>
                    <span className="font-mono text-[#D49B35] tabular-nums">{pt.rate}%</span>
                  </div>
                  <div className="text-[11px] text-[#7D8590] truncate mt-1">{pt.target}</div>
                  <div className="mt-3 h-1.5 bg-[#1B202C] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D49B35] transition-all"
                      style={{ width: `${pt.rate}%` }}
                    />
                  </div>
                  <div className="mt-2 text-[11px] text-[#8B949E] font-mono tabular-nums">
                    {pt.passed} / {pt.total} rules passed
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 border border-[#1E232E] bg-[#11141B] rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#E6EDF3]">
              Active Rules by Method
            </h2>
            <p className="text-xs text-[#7D8590] mt-0.5">
              Explicit separation of deterministic proof vs semantic judgment
            </p>
          </div>
          <div className="divide-y divide-[#1E232E]">
            {(Object.keys(methodCounts) as Array<keyof typeof methodCounts>).map((method) => {
              const count = methodCounts[method];
              const pct = activeRules.length > 0 ? Math.round((count / activeRules.length) * 100) : 0;
              return (
                <div key={method} className="py-2.5 flex items-center justify-between text-xs">
                  <MethodText method={method} />
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#E6EDF3]">{count}</span>
                    <span className="text-[#7D8590] w-9 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Critical & High Violations + Recent Evaluations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#E6EDF3]">
              Critical & High Severity Violations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('evaluations')}
              className="text-xs text-[#8B949E] hover:text-[#E6EDF3] cursor-pointer"
            >
              All evaluations
            </button>
          </div>
          {criticalHighOpen.length === 0 ? (
            <div className="p-6 text-xs text-[#7D8590]">
              No unresolved critical or high severity findings across recent evaluations.
            </div>
          ) : (
            <div className="divide-y divide-[#1E232E]">
              {criticalHighOpen.slice(0, 6).map((f) => (
                <div
                  key={f.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-[#151923] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-[#D49B35]">{f.ruleCode || f.ruleId}</span>
                      <span aria-hidden="true" className="text-[#3C4454]">·</span>
                      <SeverityText severity={f.severity} />
                      <span aria-hidden="true" className="text-[#3C4454]">·</span>
                      <span className="font-mono text-[#7D8590]">v{f.ruleVersion}</span>
                    </div>
                    <div className="text-xs font-medium text-[#E6EDF3] truncate">
                      {f.ruleName || f.explanation}
                    </div>
                    {f.location && (
                      <div className="text-[11px] font-mono text-[#7D8590] truncate">
                        {f.location}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <ResolutionText status={f.resolutionStatus} />
                    <button
                      type="button"
                      onClick={() => onSelectEvaluation(f.evaluationId)}
                      className="text-xs text-[#A6B0BD] hover:text-[#E6EDF3] underline underline-offset-4 cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Rule & Governance Changes */}
        <div className="lg:col-span-5 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#E6EDF3]">Recent Governance Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs text-[#8B949E] hover:text-[#E6EDF3] cursor-pointer"
            >
              Audit log
            </button>
          </div>
          {auditEvents.length === 0 ? (
            <div className="p-6 text-xs text-[#7D8590]">No governance events recorded yet.</div>
          ) : (
            <div className="divide-y divide-[#1E232E]">
              {auditEvents.slice(0, 6).map((evt) => (
                <div key={evt.id} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#7D8590]">
                    <span className="font-mono text-[#A6B0BD]">{evt.action}</span>
                    <span className="font-mono tabular-nums">{formatTimestamp(evt.timestamp)}</span>
                  </div>
                  <p className="text-xs text-[#C9D1D9] leading-relaxed">{evt.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Evaluations Table */}
      <section className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#E6EDF3]">Recent Evaluations</h2>
          <button
            type="button"
            onClick={() => onNavigate('evaluations')}
            className="text-xs text-[#8B949E] hover:text-[#E6EDF3] cursor-pointer"
          >
            Open Evaluations
          </button>
        </div>
        {evaluations.length === 0 ? (
          <div className="p-6 text-xs text-[#7D8590]">
            No evaluations have been executed yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E232E] text-[11px] text-[#7D8590]">
                  <th className="py-2.5 px-5 font-medium">Project</th>
                  <th className="py-2.5 px-4 font-medium">Target</th>
                  <th className="py-2.5 px-4 font-medium">Result</th>
                  <th className="py-2.5 px-4 font-medium text-right">Pass</th>
                  <th className="py-2.5 px-4 font-medium text-right">Fail</th>
                  <th className="py-2.5 px-4 font-medium text-right">Warn</th>
                  <th className="py-2.5 px-4 font-medium text-right">Unverified</th>
                  <th className="py-2.5 px-5 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E232E] text-xs">
                {evaluations.slice(0, 8).map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => onSelectEvaluation(ev.id)}
                    className="hover:bg-[#151923] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-medium text-[#E6EDF3] whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProject(ev.projectId);
                        }}
                        className="hover:underline cursor-pointer"
                      >
                        {ev.projectName || ev.projectId}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-[#C9D1D9] max-w-xs truncate">{ev.target}</td>
                    <td className="py-3 px-4">
                      <FindingResultLabel result={ev.overallResult} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                      {ev.summary.passed}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-400">
                      {ev.summary.failed}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400">
                      {ev.summary.warnings}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#8B949E]">
                      {ev.summary.unableToEvaluate}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-[#7D8590] whitespace-nowrap">
                      {formatTimestamp(ev.completedAt || ev.startedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active Canons Quick Index */}
      <section className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#E6EDF3]">Active Standards Summary</h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="text-xs text-[#8B949E] hover:text-[#E6EDF3] cursor-pointer"
          >
            Browse Canon Library
          </button>
        </div>
        <div className="divide-y divide-[#1E232E]">
          {activeRules.slice(0, 5).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRule(r.canonId, r.id)}
              className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#151923] transition-colors cursor-pointer"
            >
              <div className="min-w-0 flex items-center gap-3">
                <span className="font-mono text-xs text-[#D49B35] w-16 shrink-0">{r.code}</span>
                <span className="text-xs font-medium text-[#E6EDF3] truncate">{r.name}</span>
              </div>
              <div className="flex items-center gap-4 shrink-0 text-xs">
                <span className="text-[#7D8590] hidden sm:inline">{r.category}</span>
                <SeverityText severity={r.severity} />
                <span className="font-mono text-[#7D8590] tabular-nums">v{r.version}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
