import {
  ChevronDown,
  ChevronRight,
  Eye,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { bumpSemver } from '../services/canonStore';
import {
  RULE_CATEGORIES,
  type Canon,
  type EvaluationMethod,
  type LifecycleStatus,
  type MachineConfig,
  type Rule,
  type RuleScope,
  type Severity,
} from '../types/canon';
import { MethodText, SeverityText } from './StatusLabels';

interface CanonEditorViewProps {
  canons: Canon[];
  selectedCanonId: string | null;
  onSelectCanon: (canonId: string) => void;
  rulesByCanon: Record<string, Rule[]>;
  onUpdateCanon: (
    canonId: string,
    updates: Partial<Pick<Canon, 'name' | 'description' | 'domain' | 'version' | 'status' | 'isTemplate'>>
  ) => Promise<void>;
  onCreateRule: (
    canonId: string,
    input: Omit<Rule, 'id' | 'workspaceId' | 'canonId' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<Rule>;
  onUpdateRule: (
    canonId: string,
    ruleId: string,
    updates: Omit<Rule, 'id' | 'workspaceId' | 'canonId' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    changeSummary: string
  ) => Promise<void>;
  onDeleteRule: (canonId: string, ruleId: string, ruleCode: string) => Promise<void>;
  onOpenRuleDetail: (canonId: string, ruleId: string) => void;
}

export function CanonEditorView({
  canons,
  selectedCanonId,
  onSelectCanon,
  rulesByCanon,
  onUpdateCanon,
  onCreateRule,
  onUpdateRule,
  onDeleteRule,
  onOpenRuleDetail,
}: CanonEditorViewProps) {
  const activeCanon = canons.find((c) => c.id === selectedCanonId) ?? canons[0] ?? null;
  const canonRules = activeCanon ? rulesByCanon[activeCanon.id] ?? [] : [];

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Canon metadata drawer
  const [editingCanonMeta, setEditingCanonMeta] = useState(false);
  const [canonName, setCanonName] = useState('');
  const [canonDesc, setCanonDesc] = useState('');
  const [canonDomain, setCanonDomain] = useState('');
  const [canonVersion, setCanonVersion] = useState('');
  const [canonStatus, setCanonStatus] = useState<LifecycleStatus>('Active');
  const [canonTemplate, setCanonTemplate] = useState(false);

  // Rule editor form state
  const [code, setCode] = useState('SEC-010');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rationale, setRationale] = useState('');
  const [category, setCategory] = useState<string>('Security');
  const [severity, setSeverity] = useState<Severity>('High');
  const [evaluationMethod, setEvaluationMethod] = useState<EvaluationMethod>('Deterministic');
  const [scope, setScope] = useState<RuleScope>('File');
  const [status, setStatus] = useState<LifecycleStatus>('Active');
  const [version, setVersion] = useState('1.0.0');
  const [bumpMode, setBumpMode] = useState<'none' | 'patch' | 'minor' | 'major'>('patch');
  const [changeSummary, setChangeSummary] = useState('');
  const [criteria, setCriteria] = useState<string[]>(['']);
  const [compliantExample, setCompliantExample] = useState('');
  const [nonCompliantExample, setNonCompliantExample] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [machineConfig, setMachineConfig] = useState<MachineConfig>({});
  const [regexTestInput, setRegexTestInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeCanon) return;
    setCanonName(activeCanon.name);
    setCanonDesc(activeCanon.description);
    setCanonDomain(activeCanon.domain || 'Engineering');
    setCanonVersion(activeCanon.version);
    setCanonStatus(activeCanon.status);
    setCanonTemplate(Boolean(activeCanon.isTemplate));
  }, [activeCanon]);

  useEffect(() => {
    if (!activeCanon) return;
    const rules = rulesByCanon[activeCanon.id] ?? [];
    if (isCreatingNew) return;
    if (selectedRuleId && rules.some((r) => r.id === selectedRuleId)) return;
    setSelectedRuleId(rules[0]?.id ?? null);
  }, [activeCanon, rulesByCanon, selectedRuleId, isCreatingNew]);

  const activeRule = !isCreatingNew
    ? canonRules.find((r) => r.id === selectedRuleId) ?? null
    : null;

  useEffect(() => {
    if (isCreatingNew) {
      const nextNum = String(canonRules.length + 1).padStart(3, '0');
      setCode(`STD-${nextNum}`);
      setName('');
      setDescription('');
      setRationale('');
      setCategory('Security');
      setSeverity('High');
      setEvaluationMethod('Deterministic');
      setScope('File');
      setStatus('Draft');
      setVersion('1.0.0');
      setBumpMode('none');
      setChangeSummary('Initial rule definition');
      setCriteria(['']);
      setCompliantExample('');
      setNonCompliantExample('');
      setMachineConfig({});
      setShowAdvanced(false);
      return;
    }

    if (activeRule) {
      setCode(activeRule.code);
      setName(activeRule.name);
      setDescription(activeRule.description);
      setRationale(activeRule.rationale);
      setCategory(activeRule.category);
      setSeverity(activeRule.severity);
      setEvaluationMethod(activeRule.evaluationMethod);
      setScope(activeRule.scope);
      setStatus(activeRule.status);
      setVersion(activeRule.version);
      setBumpMode('patch');
      setChangeSummary('');
      setCriteria(activeRule.criteria && activeRule.criteria.length > 0 ? activeRule.criteria : ['']);
      setCompliantExample(activeRule.compliantExample ?? '');
      setNonCompliantExample(activeRule.nonCompliantExample ?? '');
      setMachineConfig(activeRule.machineConfig ?? {});
      setShowAdvanced(
        Boolean(
          activeRule.machineConfig?.forbiddenPattern ||
            activeRule.machineConfig?.requiredPattern ||
            activeRule.machineConfig?.fileGlob
        )
      );
    }
  }, [activeRule, isCreatingNew, canonRules.length]);

  if (!activeCanon) {
    return (
      <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-10 text-center text-xs text-[#8B949E]">
        Create a Canon in the Canon Library to start defining rules.
      </div>
    );
  }

  const categoriesPresent = Array.from(
    new Set([...RULE_CATEGORIES, ...canonRules.map((r) => r.category)])
  );

  const visibleRules = canonRules.filter(
    (r) => categoryFilter === 'All' || r.category === categoryFilter
  );

  const handleSaveCanonMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateCanon(activeCanon.id, {
        name: canonName.trim(),
        description: canonDesc.trim(),
        domain: canonDomain.trim(),
        version: /^\d+\.\d+\.\d+$/.test(canonVersion.trim()) ? canonVersion.trim() : activeCanon.version,
        status: canonStatus,
        isTemplate: canonTemplate,
      });
      setEditingCanonMeta(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setSaving(true);
    setSavedNotice(null);

    const nextVersion =
      !isCreatingNew && bumpMode !== 'none' ? bumpSemver(version, bumpMode) : version;

    const payload = {
      code: code.trim() || 'STD-001',
      name: name.trim(),
      description: description.trim(),
      rationale: rationale.trim() || 'Required governance standard.',
      category,
      severity,
      evaluationMethod,
      scope,
      status,
      version: nextVersion,
      criteria: criteria.map((c) => c.trim()).filter(Boolean),
      compliantExample,
      nonCompliantExample,
      machineConfig,
    };

    try {
      if (isCreatingNew) {
        const created = await onCreateRule(activeCanon.id, payload);
        setIsCreatingNew(false);
        setSelectedRuleId(created.id);
        setSavedNotice(`Created ${created.code} v${created.version}`);
      } else if (activeRule) {
        await onUpdateRule(
          activeCanon.id,
          activeRule.id,
          payload,
          changeSummary.trim() || `Updated ${payload.code} specification`
        );
        setVersion(nextVersion);
        setChangeSummary('');
        setSavedNotice(`Saved ${payload.code} v${nextVersion}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const evaluateRegexTest = (): string | null => {
    if (!regexTestInput.trim()) return null;
    if (machineConfig.forbiddenPattern) {
      try {
        const re = new RegExp(machineConfig.forbiddenPattern, 'i');
        if (re.test(regexTestInput)) {
          return 'Violation detected: matched forbiddenPattern.';
        }
      } catch {
        return 'Invalid forbiddenPattern regular expression.';
      }
    }
    if (machineConfig.requiredPattern) {
      try {
        const re = new RegExp(machineConfig.requiredPattern, 'im');
        if (!re.test(regexTestInput)) {
          return 'Violation detected: requiredPattern not found.';
        }
      } catch {
        return 'Invalid requiredPattern regular expression.';
      }
    }
    return 'Passed configured pattern checks.';
  };

  const regexPreview = evaluateRegexTest();

  return (
    <div className="space-y-5">
      {/* Canon Header & Metadata Bar */}
      <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeCanon.id}
              onChange={(e) => {
                setIsCreatingNew(false);
                setSelectedRuleId(null);
                onSelectCanon(e.target.value);
              }}
              aria-label="Select Canon"
              className="px-3 py-1.5 text-xs font-medium bg-[#0B0D12] border border-[#282E3B] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
            >
              {canons.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (v{c.version})
                </option>
              ))}
            </select>
            <span className="text-xs text-[#7D8590] font-mono">
              {activeCanon.status} · {canonRules.length} rules
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setEditingCanonMeta((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium border border-[#232834] text-[#C9D1D9] hover:text-[#E6EDF3] hover:border-[#32394A] rounded-md transition-colors cursor-pointer"
            >
              {editingCanonMeta ? 'Close Metadata' : 'Edit Canon Metadata'}
            </button>
            <button
              type="button"
              onClick={() => setIsCreatingNew(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Rule</span>
            </button>
          </div>
        </div>

        {editingCanonMeta && (
          <form
            onSubmit={handleSaveCanonMeta}
            className="mt-4 pt-4 border-t border-[#1E232E] grid grid-cols-1 md:grid-cols-12 gap-3 text-xs"
          >
            <div className="md:col-span-4">
              <label className="block text-[#8B949E] mb-1">Canon Name</label>
              <input
                value={canonName}
                onChange={(e) => setCanonName(e.target.value)}
                className="w-full px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[#8B949E] mb-1">Domain</label>
              <input
                value={canonDomain}
                onChange={(e) => setCanonDomain(e.target.value)}
                className="w-full px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[#8B949E] mb-1">Version</label>
              <input
                value={canonVersion}
                onChange={(e) => setCanonVersion(e.target.value)}
                className="w-full px-3 py-1.5 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[#8B949E] mb-1">Status</label>
              <select
                value={canonStatus}
                onChange={(e) => setCanonStatus(e.target.value as LifecycleStatus)}
                className="w-full px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
              >
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
                <option value="Deprecated">Deprecated</option>
              </select>
            </div>
            <div className="md:col-span-9">
              <label className="block text-[#8B949E] mb-1">Description</label>
              <input
                value={canonDesc}
                onChange={(e) => setCanonDesc(e.target.value)}
                className="w-full px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
              />
            </div>
            <div className="md:col-span-3 flex items-end justify-between gap-2">
              <label className="flex items-center gap-2 text-[#C9D1D9] pb-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={canonTemplate}
                  onChange={(e) => setCanonTemplate(e.target.checked)}
                />
                <span>Template</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-1.5 bg-[#D49B35] text-[#0A0C10] font-medium rounded-md hover:bg-[#E0AA47] cursor-pointer"
              >
                Save Canon
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Main Split: Rule List + Structured Rule Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Category Filter + Rule List */}
        <div className="lg:col-span-4 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="p-3 border-b border-[#1E232E] flex flex-wrap gap-1">
            {['All', ...categoriesPresent.filter((cat) => canonRules.some((r) => r.category === cat))].map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#1D2330] text-[#E6EDF3]'
                      : 'text-[#8B949E] hover:text-[#E6EDF3]'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          {visibleRules.length === 0 && !isCreatingNew ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-xs text-[#7D8590]">No rules in this Canon yet.</p>
              <button
                type="button"
                onClick={() => setIsCreatingNew(true)}
                className="px-3 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md cursor-pointer"
              >
                Define First Rule
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1E232E] max-h-[680px] overflow-y-auto">
              {visibleRules.map((rule) => {
                const isSelected = !isCreatingNew && rule.id === activeRule?.id;
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => {
                      setIsCreatingNew(false);
                      setSelectedRuleId(rule.id);
                      setSavedNotice(null);
                    }}
                    className={`w-full p-4 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#171C27]' : 'hover:bg-[#141821]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-[#D49B35]">{rule.code}</span>
                      <span className="font-mono text-[#7D8590] tabular-nums">
                        v{rule.version}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#E6EDF3] line-clamp-2">
                      {rule.name}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                      <SeverityText severity={rule.severity} />
                      <MethodText method={rule.evaluationMethod} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Structured Rule Editor */}
        <form
          onSubmit={handleSaveRule}
          className="lg:col-span-8 border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">
                {isCreatingNew ? 'New Structured Rule' : `Editing ${activeRule?.code ?? 'Rule'}`}
              </h2>
              {savedNotice && (
                <span className="text-xs text-emerald-400 font-medium">{savedNotice}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!isCreatingNew && activeRule && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenRuleDetail(activeCanon.id, activeRule.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#232834] text-[#C9D1D9] hover:text-[#E6EDF3] rounded-md cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect & History</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteRule(activeCanon.id, activeRule.id, activeRule.code);
                      setSelectedRuleId(null);
                    }}
                    title="Delete rule"
                    className="p-1.5 text-[#7D8590] hover:text-red-400 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : isCreatingNew ? 'Create Rule' : 'Save New Version'}</span>
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5 text-xs">
            {/* Identity Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-3">
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Rule Code</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SEC-001"
                  className="w-full px-3 py-2 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                />
              </div>
              <div className="sm:col-span-9">
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Rule Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Every API endpoint must validate authentication and authorization"
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                />
              </div>
            </div>

            {/* Governance Metadata Row */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  {RULE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="w-full px-2.5 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                  <option value="Informational">Informational</option>
                </select>
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Evaluation Method</label>
                <select
                  value={evaluationMethod}
                  onChange={(e) => setEvaluationMethod(e.target.value as EvaluationMethod)}
                  className="w-full px-2.5 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  <option value="Deterministic">Deterministic</option>
                  <option value="AI-Assisted">AI-Assisted</option>
                  <option value="Manual Review">Manual Review</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Scope</label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as RuleScope)}
                  className="w-full px-2.5 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  <option value="Workspace">Workspace</option>
                  <option value="Project">Project</option>
                  <option value="Directory">Directory</option>
                  <option value="File">File</option>
                  <option value="Component">Component</option>
                </select>
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LifecycleStatus)}
                  className="w-full px-2.5 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  <option value="Draft">Draft</option>
                  <option value="Active">Active</option>
                  <option value="Deprecated">Deprecated</option>
                </select>
              </div>
            </div>

            {/* Description & Rationale */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">
                  Rule Specification
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe clearly what compliant code or artifacts must satisfy..."
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] leading-relaxed focus:outline-none focus:border-[#D49B35]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">
                  Engineering Rationale
                </label>
                <textarea
                  rows={4}
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Why this rule exists and what production risk it prevents..."
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] leading-relaxed focus:outline-none focus:border-[#D49B35]"
                />
              </div>
            </div>

            {/* Compliance Criteria */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[#A6B0BD] font-medium">Compliance Criteria</label>
                <button
                  type="button"
                  onClick={() => criteria.length < 20 && setCriteria([...criteria, ''])}
                  className="text-[#D49B35] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add criterion</span>
                </button>
              </div>
              <div className="space-y-2">
                {criteria.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-mono text-[#7D8590] w-5 text-right tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      value={item}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[idx] = e.target.value;
                        setCriteria(next);
                      }}
                      placeholder="Verifiable expectation..."
                      className="flex-1 px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                    />
                    {criteria.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCriteria(criteria.filter((_, i) => i !== idx))}
                        className="p-1 text-[#7D8590] hover:text-red-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Examples */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-emerald-400 mb-1.5 font-medium">
                  Compliant Example
                </label>
                <textarea
                  rows={5}
                  value={compliantExample}
                  onChange={(e) => setCompliantExample(e.target.value)}
                  placeholder="Code or behavior that satisfies this rule..."
                  className="w-full px-3 py-2 font-mono text-[11px] bg-[#0B0D12] border border-[#232834] rounded-md text-[#C9D1D9] leading-relaxed focus:outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="block text-red-400 mb-1.5 font-medium">
                  Non-Compliant Example
                </label>
                <textarea
                  rows={5}
                  value={nonCompliantExample}
                  onChange={(e) => setNonCompliantExample(e.target.value)}
                  placeholder="Code or behavior that violates this rule..."
                  className="w-full px-3 py-2 font-mono text-[11px] bg-[#0B0D12] border border-[#232834] rounded-md text-[#C9D1D9] leading-relaxed focus:outline-none focus:border-red-500/60"
                />
              </div>
            </div>

            {/* Optional Advanced Machine-Readable Conditions */}
            <div className="border border-[#1E232E] bg-[#0D1016] rounded-md">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-medium text-[#C9D1D9] cursor-pointer"
              >
                <span>Advanced Machine-Readable Conditions (Optional)</span>
                {showAdvanced ? (
                  <ChevronDown className="w-4 h-4 text-[#7D8590]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#7D8590]" />
                )}
              </button>
              {showAdvanced && (
                <div className="px-4 pb-4 pt-2 border-t border-[#1E232E] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[#8B949E] mb-1">Target File Glob</label>
                      <input
                        value={machineConfig.fileGlob ?? ''}
                        onChange={(e) =>
                          setMachineConfig({ ...machineConfig, fileGlob: e.target.value })
                        }
                        placeholder="src/routes/**/*.ts"
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-[#0A0C10] border border-[#232834] rounded text-[#E6EDF3]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#8B949E] mb-1">
                        Forbidden Pattern (Regex)
                      </label>
                      <input
                        value={machineConfig.forbiddenPattern ?? ''}
                        onChange={(e) =>
                          setMachineConfig({ ...machineConfig, forbiddenPattern: e.target.value })
                        }
                        placeholder="SELECT\s+\*\s+FROM"
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-[#0A0C10] border border-[#232834] rounded text-[#E6EDF3]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#8B949E] mb-1">
                        Required Pattern (Regex)
                      </label>
                      <input
                        value={machineConfig.requiredPattern ?? ''}
                        onChange={(e) =>
                          setMachineConfig({ ...machineConfig, requiredPattern: e.target.value })
                        }
                        placeholder="(requireAuth|authenticate)"
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-[#0A0C10] border border-[#232834] rounded text-[#E6EDF3]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#8B949E] mb-1">
                      Live Pattern Test Sandbox
                    </label>
                    <input
                      value={regexTestInput}
                      onChange={(e) => setRegexTestInput(e.target.value)}
                      placeholder="Paste a sample code line to verify deterministic pattern match..."
                      className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-[#0A0C10] border border-[#232834] rounded text-[#E6EDF3]"
                    />
                    {regexPreview && (
                      <p
                        className={`mt-1.5 text-[11px] font-mono ${
                          regexPreview.startsWith('Passed') ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {regexPreview}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Versioning Bar */}
            {!isCreatingNew && (
              <div className="pt-3 border-t border-[#1E232E] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[#8B949E] mb-1">
                    Version Increment (Current: v{version})
                  </label>
                  <select
                    value={bumpMode}
                    onChange={(e) =>
                      setBumpMode(e.target.value as 'none' | 'patch' | 'minor' | 'major')
                    }
                    className="w-full px-2.5 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    <option value="patch">Patch ({bumpSemver(version, 'patch')})</option>
                    <option value="minor">Minor ({bumpSemver(version, 'minor')})</option>
                    <option value="major">Major ({bumpSemver(version, 'major')})</option>
                    <option value="none">Keep v{version}</option>
                  </select>
                </div>
                <div className="sm:col-span-8">
                  <label className="block text-[#8B949E] mb-1">Change History Note</label>
                  <input
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="Reason for updating criteria, severity, or examples..."
                    className="w-full px-3 py-1.5 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  />
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
