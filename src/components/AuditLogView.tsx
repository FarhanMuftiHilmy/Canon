import { Search } from 'lucide-react';
import { useState } from 'react';
import type { AuditEvent, AuditResourceType } from '../types/canon';
import { formatTimestamp } from './StatusLabels';

interface AuditLogViewProps {
  events: AuditEvent[];
}

const RESOURCE_FILTERS: Array<'All' | AuditResourceType> = [
  'All',
  'Rule',
  'Canon',
  'Project',
  'ProjectCanon',
  'Evaluation',
  'Finding',
  'Integration',
];

export function AuditLogView({ events }: AuditLogViewProps) {
  const [search, setSearch] = useState('');
  const [resourceFilter, setResourceFilter] = useState<'All' | AuditResourceType>('All');

  const filtered = events.filter((evt) => {
    if (resourceFilter !== 'All' && evt.resourceType !== resourceFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      evt.summary.toLowerCase().includes(q) ||
      evt.action.toLowerCase().includes(q) ||
      evt.actorName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#7D8590] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter audit events..."
            className="pl-8 pr-3 py-1.5 text-xs bg-[#11141B] border border-[#232834] rounded-md text-[#E6EDF3] placeholder:text-[#636B78] focus:outline-none focus:border-[#D49B35] w-64"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#11141B] border border-[#1E232E] rounded-md">
          {RESOURCE_FILTERS.map((rf) => (
            <button
              key={rf}
              type="button"
              onClick={() => setResourceFilter(rf)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                resourceFilter === rf
                  ? 'bg-[#1D2330] text-[#E6EDF3]'
                  : 'text-[#8B949E] hover:text-[#E6EDF3]'
              }`}
            >
              {rf}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-[#1E232E] bg-[#11141B] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#7D8590]">
            No audit events match the active filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E232E] text-[11px] text-[#7D8590]">
                  <th className="py-2.5 px-5 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Resource</th>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                  <th className="py-2.5 px-5 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E232E] text-xs">
                {filtered.map((evt) => (
                  <tr key={evt.id} className="hover:bg-[#141821] transition-colors">
                    <td className="py-3 px-5 font-mono text-[#7D8590] tabular-nums whitespace-nowrap">
                      {formatTimestamp(evt.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#D49B35] whitespace-nowrap">
                      {evt.action}
                    </td>
                    <td className="py-3 px-4 text-[#A6B0BD] whitespace-nowrap">
                      {evt.resourceType}
                    </td>
                    <td className="py-3 px-4 text-[#C9D1D9] whitespace-nowrap">
                      {evt.actorName}
                    </td>
                    <td className="py-3 px-5 text-[#E6EDF3]">{evt.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
