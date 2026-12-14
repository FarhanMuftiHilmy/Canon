import {
  Copy,
  Download,
  FileUp,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { Canon, LifecycleStatus, Project, Rule } from '../types/canon';
import { LifecycleText } from './StatusLabels';

interface CanonLibraryViewProps {
  canons: Canon[];
  rulesByCanon: Record<string, Rule[]>;
  projects: Project[];
  onCreateCanon: (input: {
    name: string;
    description: string;
    domain: string;
    version: string;
    status: LifecycleStatus;
    isTemplate: boolean;
  }) => Promise<Canon>;
  onDuplicateCanon: (canon: Canon, customName?: string) => Promise<void>;
  onImportCanon: (payload: {
    name: string;
    description: string;
    domain?: string;
    version?: string;
    rules: Array<Partial<Rule>>;
  }) => Promise<void>;
  onAssignCanonToProject: (projectId: string, canon: Canon) => Promise<void>;
  onOpenEditor: (canonId: string) => void;
}

export function CanonLibraryView({
  canons,
  rulesByCanon,
  projects,
  onCreateCanon,
  onDuplicateCanon,
  onImportCanon,
  onAssignCanonToProject,
  onOpenEditor,
}: CanonLibraryViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'Active' | 'Draft' | 'Deprecated' | 'templates'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [assignTargetCanon, setAssignTargetCanon] = useState<Canon | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? '');

  // Create form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [domain, setDomain] = useState('Backend Systems');
  const [version, setVersion] = useState('1.0.0');
  const [status, setStatus] = useState<LifecycleStatus>('Active');
  const [isTemplate, setIsTemplate] = useState(false);
  const [busy, setBusy] = useState(false);

  // Import state
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const filtered = canons.filter((c) => {
    const matchesSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase()) ||
      (c.domain ?? '').toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === 'templates') return Boolean(c.isTemplate);
    if (filter !== 'all') return c.status === filter;
    return true;
  });

  const handleExport = (canon: Canon) => {
    const rules = rulesByCanon[canon.id] ?? [];
    const exportObj = {
      schema: 'canon.standard/v1',
      name: canon.name,
      description: canon.description,
      domain: canon.domain,
      version: canon.version,
      status: canon.status,
      rules: rules.map((r) => ({
        code: r.code,
        name: r.name,
        description: r.description,
        rationale: r.rationale,
        category: r.category,
        severity: r.severity,
        evaluationMethod: r.evaluationMethod,
        scope: r.scope,
        status: r.status,
        version: r.version,
        criteria: r.criteria ?? [],
        compliantExample: r.compliantExample ?? '',
        nonCompliantExample: r.nonCompliantExample ?? '',
        machineConfig: r.machineConfig,
      })),
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${canon.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-v${canon.version}.canon.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const created = await onCreateCanon({
        name: name.trim(),
        description: description.trim() || 'Structured engineering standard.',
        domain: domain.trim(),
        version: /^\d+\.\d+\.\d+$/.test(version.trim()) ? version.trim() : '1.0.0',
        status,
        isTemplate,
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      onOpenEditor(created.id);
    } finally {
      setBusy(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    try {
      const parsed = JSON.parse(importJson);
      if (!parsed || typeof parsed.name !== 'string' || !Array.isArray(parsed.rules)) {
        setImportError('JSON must include "name" (string) and "rules" (array).');
        return;
      }
      setBusy(true);
      await onImportCanon(parsed);
      setShowImport(false);
      setImportJson('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid JSON payload.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7D8590] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter Canons by name or domain..."
              className="pl-8 pr-3 py-1.5 text-xs bg-[#11141B] border border-[#232834] rounded-md text-[#E6EDF3] placeholder:text-[#636B78] focus:outline-none focus:border-[#D49B35] w-64"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#11141B] border border-[#1E232E] rounded-md">
            {(
              [
                ['all', 'All'],
                ['Active', 'Active'],
                ['Draft', 'Draft'],
                ['templates', 'Templates'],
                ['Deprecated', 'Deprecated'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filter === key
                    ? 'bg-[#1D2330] text-[#E6EDF3]'
                    : 'text-[#8B949E] hover:text-[#E6EDF3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#282E3B] bg-[#11141B] hover:border-[#3A4356] text-[#C9D1D9] rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Canon</span>
          </button>
        </div>
      </div>

      {/* Canons List */}
      {filtered.length === 0 ? (
        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[#E6EDF3]">No matching Canons found</p>
          <p className="text-xs text-[#7D8590] max-w-md mx-auto">
            Create a Canon to bundle structured engineering rules into an enforceable standard.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Canon</span>
          </button>
        </div>
      ) : (
        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg divide-y divide-[#1E232E]">
          {filtered.map((canon) => {
            const rules = rulesByCanon[canon.id] ?? [];
            const activeCount = rules.filter((r) => r.status === 'Active').length;
            return (
              <div
                key={canon.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#141821] transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#7D8590]">
                    <span className="font-mono text-[#D49B35]">v{canon.version}</span>
                    <span aria-hidden="true">·</span>
                    <LifecycleText status={canon.status} />
                    <span aria-hidden="true">·</span>
                    <span>{canon.domain || 'Engineering'}</span>
                    {canon.isTemplate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C9D1D9]">Reusable Template</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeCount} active / {rules.length} rules
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenEditor(canon.id)}
                    className="text-left text-base font-semibold text-[#E6EDF3] hover:text-[#D49B35] transition-colors cursor-pointer"
                  >
                    {canon.name}
                  </button>
                  <p className="text-xs text-[#9BA3B0] max-w-2xl leading-relaxed">
                    {canon.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenEditor(canon.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#181D27] border border-[#282E3B] hover:border-[#3E475B] text-[#E6EDF3] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Open Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignTargetCanon(canon);
                      setSelectedProjectId(projects[0]?.id ?? '');
                    }}
                    disabled={projects.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#232834] text-[#A6B0BD] hover:text-[#E6EDF3] hover:border-[#32394A] rounded-md transition-colors whitespace-nowrap disabled:opacity-40 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Assign</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDuplicateCanon(
                        canon,
                        canon.isTemplate ? `${canon.name} — Custom` : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#232834] text-[#A6B0BD] hover:text-[#E6EDF3] hover:border-[#32394A] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {canon.isTemplate ? (
                      <Sparkles className="w-3.5 h-3.5 text-[#D49B35]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{canon.isTemplate ? 'Use Template' : 'Duplicate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(canon)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#232834] text-[#A6B0BD] hover:text-[#E6EDF3] hover:border-[#32394A] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Canon Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-lg border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">Create New Canon</h3>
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
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Canon Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Go Development Standard"
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope, intent, and systems governed by this standard..."
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Domain</label>
                  <input
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                  />
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Version</label>
                  <input
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                  />
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as LifecycleStatus)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Active">Active</option>
                    <option value="Deprecated">Deprecated</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-[#C9D1D9] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTemplate}
                  onChange={(e) => setIsTemplate(e.target.checked)}
                  className="rounded border-[#282E3B] bg-[#0B0D12]"
                />
                <span>Publish as reusable workspace template</span>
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
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Creating...' : 'Create & Open Editor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Canon JSON Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-lg border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">Import Canon JSON</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#8B949E]">
                Paste an exported <span className="font-mono text-[#C9D1D9]">.canon.json</span>{' '}
                payload or upload a file to import its rules as a new Draft Canon.
              </p>
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then(setImportJson);
                }}
                className="block w-full text-xs text-[#9BA3B0]"
              />
              <textarea
                rows={8}
                required
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='{ "name": "Performance Standard", "description": "...", "rules": [...] }'
                className="w-full px-3 py-2 font-mono text-[11px] bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3] focus:outline-none focus:border-[#D49B35]"
              />
              {importError && <p className="text-red-400">{importError}</p>}
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Importing...' : 'Import Canon'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Canon to Project Modal */}
      {assignTargetCanon && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                Assign {assignTargetCanon.name}
              </h3>
              <button
                type="button"
                onClick={() => setAssignTargetCanon(null)}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Target Project</label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[#7D8590]">
                Pins version <span className="font-mono text-[#D49B35]">v{assignTargetCanon.version}</span>{' '}
                with Blocking enforcement. You can adjust enforcement mode per project anytime.
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setAssignTargetCanon(null)}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!selectedProjectId) return;
                  await onAssignCanonToProject(selectedProjectId, assignTargetCanon);
                  setAssignTargetCanon(null);
                }}
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
              >
                Assign to Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
