import type { Timestamp } from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Layers,
  MinusCircle,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  EvaluationMethod,
  FindingResult,
  LifecycleStatus,
  OverallResult,
  ResolutionStatus,
  Severity,
} from '../types/canon';

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function SeverityText({ severity }: { severity: Severity }) {
  const styles: Record<Severity, string> = {
    Critical: 'text-red-400',
    High: 'text-orange-400',
    Medium: 'text-amber-400',
    Low: 'text-sky-400',
    Informational: 'text-[#8B949E]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[severity]}`}>
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      <span>{severity}</span>
    </span>
  );
}

export function LifecycleText({ status }: { status: LifecycleStatus }) {
  const styles: Record<LifecycleStatus, string> = {
    Active: 'text-emerald-400',
    Draft: 'text-amber-400',
    Deprecated: 'text-[#7D8590]',
  };
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${styles[status]}`}>
      {status}
    </span>
  );
}

export function MethodText({ method }: { method: EvaluationMethod }) {
  const iconMap: Record<EvaluationMethod, typeof Cpu> = {
    Deterministic: Cpu,
    'AI-Assisted': Layers,
    'Manual Review': UserCheck,
    Hybrid: Layers,
  };
  const Icon = iconMap[method];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#A6B0BD] whitespace-nowrap">
      <Icon className="w-3.5 h-3.5 text-[#7D8590] shrink-0" />
      <span>{method}</span>
    </span>
  );
}

export function FindingResultLabel({ result }: { result: FindingResult | OverallResult }) {
  switch (result) {
    case 'Pass':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Pass</span>
        </span>
      );
    case 'Fail':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Fail</span>
        </span>
      );
    case 'Warning':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Warning</span>
        </span>
      );
    case 'Not Applicable':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D8590] whitespace-nowrap">
          <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Not Applicable</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A6B0BD] whitespace-nowrap">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{result}</span>
        </span>
      );
  }
}

export function ResolutionText({ status }: { status: ResolutionStatus }) {
  const styles: Record<ResolutionStatus, string> = {
    Open: 'text-red-400',
    'Requires Review': 'text-amber-400',
    Accepted: 'text-[#8B949E]',
    Resolved: 'text-emerald-400',
  };
  return <span className={`text-xs font-medium whitespace-nowrap ${styles[status]}`}>{status}</span>;
}
