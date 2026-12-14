import { Check, Copy, Plus, Settings2, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import type {
  Canon,
  Integration,
  IntegrationPolicy,
  IntegrationProvider,
  IntegrationStatus,
  Rule,
  Workspace,
} from '../types/canon';

interface IntegrationsViewProps {
  workspace: Workspace;
  integrations: Integration[];
  canons: Canon[];
  rulesByCanon: Record<string, Rule[]>;
  onSaveIntegration: (input: {
    id?: string;
    provider: IntegrationProvider;
    name: string;
    status: IntegrationStatus;
    endpointOrTarget: string;
    enforcementPolicy: IntegrationPolicy;
  }) => Promise<void>;
}

const PROVIDERS: IntegrationProvider[] = ['GitHub', 'GitLab', 'CI/CD', 'MCP', 'REST API'];

export function IntegrationsView({
  workspace,
  integrations,
  canons,
  rulesByCanon,
  onSaveIntegration,
}: IntegrationsViewProps) {
  const [editing, setEditing] = useState<Integration | null>(null);
  const [creating, setCreating] = useState(false);
  const [provider, setProvider] = useState<IntegrationProvider>('GitLab');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<IntegrationStatus>('Configured');
  const [endpointOrTarget, setEndpointOrTarget] = useState('');
  const [enforcementPolicy, setEnforcementPolicy] = useState<IntegrationPolicy>('Advisory');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const openEdit = (item: Integration) => {
    setEditing(item);
    setCreating(false);
    setProvider(item.provider);
    setName(item.name);
    setStatus(item.status);
    setEndpointOrTarget(item.endpointOrTarget || '');
    setEnforcementPolicy(item.enforcementPolicy);
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setProvider('GitLab');
    setName('GitLab CI — Standards Gate');
    setStatus('Configured');
    setEndpointOrTarget('gitlab.com/org/platform');
    setEnforcementPolicy('Advisory');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveIntegration({
      ...(editing ? { id: editing.id } : {}),
      provider,
      name: name.trim(),
      status,
      endpointOrTarget: endpointOrTarget.trim(),
      enforcementPolicy,
    });
    setEditing(null);
    setCreating(false);
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        canon: {
          command: 'npx',
          args: ['@canon-governance/mcp-server', '--workspace', workspace.slug],
        },
      },
    },
    null,
    2
  );

  const activeRules = canons
    .filter((c) => c.status === 'Active')
    .flatMap((c) => (rulesByCanon[c.id] ?? []).filter((r) => r.status === 'Active'));

  const agentsMdExport = `# ${workspace.name} — Canon Engineering Standards\n\n${activeRules
    .map(
      (r) =>
        `## ${r.code}: ${r.name} (${r.severity} · v${r.version})\n${r.description}\n- Method: ${r.evaluationMethod}\n- Rationale: ${r.rationale}`
    )
    .join('\n\n')}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-[#8B949E]">
          Connect repositories, CI pipelines, MCP-compatible AI assistants, and REST APIs.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] hover:bg-white rounded-md transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Integration</span>
        </button>
      </div>

      {/* Configured Provider Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {integrations.map((item) => (
          <div
            key={item.id}
            className="border border-[#1E232E] bg-[#11141B] rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#D49B35]">{item.provider}</span>
                <span
                  className={
                    item.status === 'Connected'
                      ? 'text-emerald-400 font-medium'
                      : item.status === 'Configured'
                        ? 'text-amber-400 font-medium'
                        : 'text-[#7D8590]'
                  }
                >
                  {item.status}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[#E6EDF3]">{item.name}</h3>
              {item.endpointOrTarget && (
                <div className="text-xs font-mono text-[#8B949E] truncate">
                  {item.endpointOrTarget}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#1E232E] flex items-center justify-between text-xs">
              <span className="text-[#7D8590]">
                Policy: <span className="text-[#C9D1D9]">{item.enforcementPolicy}</span>
              </span>
              <button
                type="button"
                onClick={() => openEdit(item)}
                className="inline-flex items-center gap-1.5 text-xs text-[#C9D1D9] hover:text-[#E6EDF3] cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Configure</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* AI Client & MCP Portability Exports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E6EDF3]">
              <Terminal className="w-4 h-4 text-[#D49B35]" />
              <span>MCP Client Configuration</span>
            </div>
            <button
              type="button"
              onClick={() => copyText('mcp', mcpSnippet)}
              className="inline-flex items-center gap-1 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
            >
              {copiedId === 'mcp' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'mcp' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-4 bg-[#0A0C10] font-mono text-[11px] text-[#C9D1D9] overflow-x-auto leading-relaxed">
            {mcpSnippet}
          </pre>
        </div>

        <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between">
            <div className="text-xs font-semibold text-[#E6EDF3]">
              Portable AI Instruction Bundle ({activeRules.length} active rules)
            </div>
            <button
              type="button"
              onClick={() => copyText('agents', agentsMdExport)}
              className="inline-flex items-center gap-1 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
            >
              {copiedId === 'agents' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'agents' ? 'Copied' : 'Copy Markdown'}</span>
            </button>
          </div>
          <pre className="p-4 bg-[#0A0C10] font-mono text-[11px] text-[#9BA3B0] overflow-x-auto max-h-48 leading-relaxed whitespace-pre-wrap">
            {agentsMdExport}
          </pre>
        </div>
      </div>

      {/* Add / Edit Integration Modal */}
      {(creating || editing) && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md border border-[#282E3B] bg-[#11141B] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                {editing ? `Configure ${editing.provider}` : 'Add Provider Integration'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setCreating(false);
                }}
                className="text-[#7D8590] hover:text-[#E6EDF3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              {!editing && (
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Provider</label>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as IntegrationProvider)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">Display Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div>
                <label className="block text-[#A6B0BD] mb-1.5 font-medium">
                  Repository / Endpoint Target
                </label>
                <input
                  value={endpointOrTarget}
                  onChange={(e) => setEndpointOrTarget(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as IntegrationStatus)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    <option value="Connected">Connected</option>
                    <option value="Configured">Configured</option>
                    <option value="Disconnected">Disconnected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#A6B0BD] mb-1.5 font-medium">
                    Enforcement Policy
                  </label>
                  <select
                    value={enforcementPolicy}
                    onChange={(e) => setEnforcementPolicy(e.target.value as IntegrationPolicy)}
                    className="w-full px-3 py-2 bg-[#0B0D12] border border-[#232834] rounded-md text-[#E6EDF3]"
                  >
                    <option value="Blocking">Blocking</option>
                    <option value="Advisory">Advisory</option>
                    <option value="Read-Only">Read-Only</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#1E232E] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setCreating(false);
                }}
                className="px-3.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E6EDF3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white cursor-pointer"
              >
                Save Integration
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
