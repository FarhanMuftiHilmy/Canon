import { ArrowRight, CheckCircle2, Lock, Scale, ShieldCheck } from 'lucide-react';
import { CanonSeal } from './CanonSeal';

interface AuthGateProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function AuthGate({ onSignIn, signingIn, error }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-[#0A0C10] text-[#E6EDF3] flex flex-col">
      <header className="border-b border-[#1E232E] px-6 md:px-10 h-16 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <CanonSeal size={22} className="text-[#E6EDF3]" />
          <span className="font-display text-base font-semibold tracking-tight text-[#E6EDF3]">
            Canon
          </span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-xs text-[#8B949E]">
          <span>Explicit Standards</span>
          <span aria-hidden="true">·</span>
          <span>Measurable Enforcement</span>
          <span aria-hidden="true">·</span>
          <span>AI Independence</span>
        </div>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
        >
          {signingIn ? 'Signing in...' : 'Sign in with Google'}
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 md:px-10 py-14 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-medium text-[#D49B35] tracking-wide">
            Engineering Governance Layer
          </p>
          <h1
            className="font-display text-3xl md:text-5xl font-semibold tracking-tight text-[#E6EDF3] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Define the rules. Enforce the standard. Verify the result.
          </h1>
          <p className="text-base text-[#9BA3B0] leading-relaxed max-w-xl">
            Canon turns informal engineering expectations into explicit, versioned rules that any
            AI coding assistant or pull request pipeline can be evaluated against.
          </p>

          {error && (
            <div className="border border-red-500/30 bg-red-950/20 rounded-md px-4 py-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-medium bg-[#E6EDF3] text-[#0A0C10] rounded-md hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{signingIn ? 'Authenticating...' : 'Sign in with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-[#7D8590]">
              Workspace-scoped storage via Firebase Auth
            </span>
          </div>

          <div className="pt-6 border-t border-[#1E232E] grid grid-cols-3 gap-6">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#E6EDF3]">
                <Scale className="w-3.5 h-3.5 text-[#D49B35]" />
                <span>Versioned Rules</span>
              </div>
              <p className="text-xs text-[#7D8590] mt-1 leading-relaxed">
                Every rule tracks rationale, examples, and change history.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#E6EDF3]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D49B35]" />
                <span>Honest Methods</span>
              </div>
              <p className="text-xs text-[#7D8590] mt-1 leading-relaxed">
                Distinguishes deterministic checks from AI confidence.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#E6EDF3]">
                <Lock className="w-3.5 h-3.5 text-[#D49B35]" />
                <span>Provider Neutral</span>
              </div>
              <p className="text-xs text-[#7D8590] mt-1 leading-relaxed">
                Export standards to GitHub, CI/CD, and MCP clients.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="border border-[#232834] bg-[#11141B] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#1E232E] flex items-center justify-between text-xs">
              <span className="font-mono text-[#E6EDF3]">API Security Standard · v1.4.0</span>
              <span className="text-emerald-400 font-medium">Active Standard</span>
            </div>
            <div className="p-5 space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#8B949E]">
                  <span className="font-mono text-[#D49B35]">SEC-001</span>
                  <span>Critical · Hybrid · v1.2.0</span>
                </div>
                <h2 className="text-sm font-semibold text-[#E6EDF3]">
                  Every API route must enforce explicit authentication and authorization
                </h2>
                <p className="text-xs text-[#9BA3B0] leading-relaxed">
                  All HTTP endpoints outside allowlisted health checks must invoke authentication
                  middleware and verify caller workspace permissions before business logic executes.
                </p>
              </div>

              <div className="border-t border-[#1E232E] pt-4 space-y-2">
                <p className="text-xs font-medium text-[#8B949E]">Compliance Criteria</p>
                <ul className="space-y-1.5 text-xs text-[#C9D1D9]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Route registration attaches requireAuth or authenticate middleware</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Handler verifies workspace ownership prior to persistence access</span>
                  </li>
                </ul>
              </div>

              <div className="border-t border-[#1E232E] pt-4 grid grid-cols-2 gap-3 text-[11px] font-mono">
                <div className="bg-[#0B0D12] border border-[#1E232E] rounded p-3">
                  <div className="text-emerald-400 mb-1.5">Compliant</div>
                  <pre className="text-[#C9D1D9] overflow-x-auto leading-relaxed">
{`router.post('/transfers',
  requireAuth,
  createTransfer)`}
                  </pre>
                </div>
                <div className="bg-[#0B0D12] border border-[#1E232E] rounded p-3">
                  <div className="text-red-400 mb-1.5">Non-Compliant</div>
                  <pre className="text-[#9BA3B0] overflow-x-auto leading-relaxed">
{`router.post('/transfers',
  createTransfer)`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
