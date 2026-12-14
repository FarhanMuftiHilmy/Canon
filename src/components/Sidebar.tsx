import {
  Activity,
  BookOpen,
  ChevronDown,
  FileCode2,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Plus,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { useState } from 'react';
import type { AppRoute, Workspace } from '../types/canon';
import { CanonSeal } from './CanonSeal';

interface SidebarProps {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  onSelectWorkspace: (wsId: string) => void;
  onOpenNewWorkspace: () => void;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  userDisplayName: string;
  userEmail: string;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'library', label: 'Canon Library', icon: BookOpen },
  { id: 'editor', label: 'Canon Editor', icon: FileCode2 },
  { id: 'evaluations', label: 'Evaluations', icon: ShieldCheck },
  { id: 'integrations', label: 'Integrations', icon: Workflow },
  { id: 'audit', label: 'Audit Log', icon: Activity },
];

export function Sidebar({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onOpenNewWorkspace,
  route,
  onNavigate,
  userDisplayName,
  userEmail,
  onSignOut,
}: SidebarProps) {
  const [wsOpen, setWsOpen] = useState(false);

  return (
    <aside className="w-64 shrink-0 border-r border-[#1E232E] bg-[#0D1016] flex flex-col min-h-screen">
      {/* Brand Lockup */}
      <div className="h-14 px-4 border-b border-[#1E232E] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <CanonSeal size={20} className="text-[#E6EDF3]" />
          <span className="font-display text-sm font-semibold tracking-tight text-[#E6EDF3]">
            Canon
          </span>
        </button>
      </div>

      {/* Workspace Selector */}
      <div className="p-3 border-b border-[#1E232E] relative">
        <button
          type="button"
          onClick={() => setWsOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-[#232834] bg-[#11141B] hover:border-[#32394A] transition-colors text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[11px] text-[#7D8590]">Workspace</div>
            <div className="text-xs font-medium text-[#E6EDF3] truncate">
              {activeWorkspace?.name ?? 'Select workspace'}
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#7D8590] shrink-0" />
        </button>

        {wsOpen && (
          <div className="absolute left-3 right-3 top-[66px] z-30 border border-[#282E3B] bg-[#141821] rounded-md shadow-xl py-1">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  onSelectWorkspace(ws.id);
                  setWsOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-xs transition-colors flex items-center justify-between cursor-pointer ${
                  ws.id === activeWorkspace?.id
                    ? 'bg-[#1D2330] text-[#E6EDF3] font-medium'
                    : 'text-[#9BA3B0] hover:bg-[#191E29] hover:text-[#E6EDF3]'
                }`}
              >
                <span className="truncate">{ws.name}</span>
                {ws.id === activeWorkspace?.id && (
                  <span className="text-[11px] text-[#D49B35] shrink-0">Active</span>
                )}
              </button>
            ))}
            <div className="border-t border-[#232834] mt-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  setWsOpen(false);
                  onOpenNewWorkspace();
                }}
                className="w-full px-3 py-2 text-left text-xs text-[#D49B35] hover:bg-[#191E29] flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New workspace</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 p-3 space-y-0.5" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            route === item.id || (route === 'rule-detail' && item.id === 'editor');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#171B24] text-[#E6EDF3] border border-[#262C3A]'
                  : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#12161F] border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D49B35]' : 'text-[#7D8590]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-[#1E232E] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#E6EDF3] truncate">{userDisplayName}</div>
          <div className="text-[11px] text-[#7D8590] truncate">{userEmail}</div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          title="Sign out"
          aria-label="Sign out"
          className="p-2 rounded-md text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#171B24] transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
