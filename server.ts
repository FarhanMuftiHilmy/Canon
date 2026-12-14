import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface RuleInput {
  id: string;
  code: string;
  name: string;
  description: string;
  rationale: string;
  category: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';
  evaluationMethod: 'Deterministic' | 'AI-Assisted' | 'Manual Review' | 'Hybrid';
  version: string;
  criteria?: string[];
  machineConfig?: {
    fileGlob?: string;
    forbiddenPattern?: string;
    requiredPattern?: string;
    minConfidence?: number;
    checkType?: string;
  };
}

interface EvaluationFindingOutput {
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  ruleVersion: string;
  severity: RuleInput['severity'];
  evaluationMethod: RuleInput['evaluationMethod'];
  result: 'Pass' | 'Fail' | 'Warning' | 'Not Applicable' | 'Unable to Evaluate';
  confidence?: number;
  explanation: string;
  evidence: string;
  location: string;
  remediation: string;
}

function runDeterministicCheck(
  rule: RuleInput,
  target: string,
  codeContent: string
): EvaluationFindingOutput | null {
  const cfg = rule.machineConfig;
  const trimmed = codeContent.trim();

  if (!trimmed) {
    return {
      ruleId: rule.id,
      ruleCode: rule.code,
      ruleName: rule.name,
      ruleVersion: rule.version,
      severity: rule.severity,
      evaluationMethod: rule.evaluationMethod,
      result: 'Unable to Evaluate',
      explanation: 'No source code or diff payload was supplied for deterministic verification.',
      evidence: 'Target artifact payload is empty.',
      location: target,
      remediation: 'Provide code, diff, or repository file contents to execute pattern checks.',
    };
  }

  if (!cfg || (!cfg.forbiddenPattern && !cfg.requiredPattern)) {
    if (rule.evaluationMethod === 'Hybrid') {
      return null; // Hand off to AI-assisted semantic pass
    }
    return {
      ruleId: rule.id,
      ruleCode: rule.code,
      ruleName: rule.name,
      ruleVersion: rule.version,
      severity: rule.severity,
      evaluationMethod: 'Deterministic',
      result: 'Unable to Evaluate',
      explanation:
        'This deterministic rule does not yet have a machine-readable forbidden or required regex pattern configured.',
      evidence: 'machineConfig.forbiddenPattern and machineConfig.requiredPattern are both unset.',
      location: target,
      remediation:
        'Open the rule in Canon Editor -> Advanced Machine Conditions and define a pattern assertion.',
    };
  }

  const lines = trimmed.split('\n');

  if (cfg.forbiddenPattern) {
    try {
      const regex = new RegExp(cfg.forbiddenPattern, 'i');
      const matchedLineIdx = lines.findIndex((line) => regex.test(line));
      if (matchedLineIdx !== -1) {
        return {
          ruleId: rule.id,
          ruleCode: rule.code,
          ruleName: rule.name,
          ruleVersion: rule.version,
          severity: rule.severity,
          evaluationMethod: rule.evaluationMethod === 'Hybrid' ? 'Deterministic' : rule.evaluationMethod,
          result: 'Fail',
          confidence: 1,
          explanation: `Deterministic pattern check matched forbidden pattern /${cfg.forbiddenPattern}/i.`,
          evidence: `Line ${matchedLineIdx + 1}: ${lines[matchedLineIdx].trim().slice(0, 220)}`,
          location: `${target}:${matchedLineIdx + 1}`,
          remediation: `Remove or refactor the forbidden pattern matching /${cfg.forbiddenPattern}/ to comply with ${rule.code}.`,
        };
      }
    } catch {
      return {
        ruleId: rule.id,
        ruleCode: rule.code,
        ruleName: rule.name,
        ruleVersion: rule.version,
        severity: rule.severity,
        evaluationMethod: 'Deterministic',
        result: 'Unable to Evaluate',
        explanation: `Invalid regular expression configured in machineConfig.forbiddenPattern: ${cfg.forbiddenPattern}`,
        evidence: 'Regex compilation failed.',
        location: target,
        remediation: 'Fix the regular expression syntax in the Canon Editor.',
      };
    }
  }

  if (cfg.requiredPattern) {
    try {
      const regex = new RegExp(cfg.requiredPattern, 'im');
      if (!regex.test(trimmed)) {
        return {
          ruleId: rule.id,
          ruleCode: rule.code,
          ruleName: rule.name,
          ruleVersion: rule.version,
          severity: rule.severity,
          evaluationMethod: rule.evaluationMethod === 'Hybrid' ? 'Deterministic' : rule.evaluationMethod,
          result: rule.severity === 'Critical' || rule.severity === 'High' ? 'Fail' : 'Warning',
          confidence: 1,
          explanation: `Deterministic check could not find required pattern /${cfg.requiredPattern}/ in submitted target.`,
          evidence: '0 matches found across submitted lines.',
          location: target,
          remediation: `Ensure the implementation satisfies ${rule.code} by including the required construct matching /${cfg.requiredPattern}/.`,
        };
      }
    } catch {
      return {
        ruleId: rule.id,
        ruleCode: rule.code,
        ruleName: rule.name,
        ruleVersion: rule.version,
        severity: rule.severity,
        evaluationMethod: 'Deterministic',
        result: 'Unable to Evaluate',
        explanation: `Invalid regular expression configured in machineConfig.requiredPattern: ${cfg.requiredPattern}`,
        evidence: 'Regex compilation failed.',
        location: target,
        remediation: 'Fix the regular expression syntax in the Canon Editor.',
      };
    }
  }

  if (rule.evaluationMethod === 'Hybrid') {
    return null; // Deterministic gate passed; proceed to semantic evaluation
  }

  return {
    ruleId: rule.id,
    ruleCode: rule.code,
    ruleName: rule.name,
    ruleVersion: rule.version,
    severity: rule.severity,
    evaluationMethod: 'Deterministic',
    result: 'Pass',
    confidence: 1,
    explanation: 'All configured deterministic pattern assertions passed on the submitted target.',
    evidence: `Checked ${lines.length} lines against configured machine assertions.`,
    location: target,
    remediation: 'No action required.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'canon-governance-engine' });
  });

  app.post('/api/evaluate', async (req, res) => {
    try {
      const { projectName, target, codeContent, rules } = req.body as {
        projectName?: string;
        target?: string;
        codeContent?: string;
        rules?: RuleInput[];
      };

      if (!target || typeof target !== 'string' || !Array.isArray(rules)) {
        return res.status(400).json({
          error: 'Invalid evaluation payload. Target and rules array are required.',
        });
      }

      const safeCode = typeof codeContent === 'string' ? codeContent : '';
      const findings: EvaluationFindingOutput[] = [];
      const semanticQueue: RuleInput[] = [];

      for (const rule of rules) {
        if (rule.evaluationMethod === 'Manual Review') {
          findings.push({
            ruleId: rule.id,
            ruleCode: rule.code,
            ruleName: rule.name,
            ruleVersion: rule.version,
            severity: rule.severity,
            evaluationMethod: 'Manual Review',
            result: 'Unable to Evaluate',
            explanation:
              'This rule requires explicit human review and cannot be marked compliant automatically.',
            evidence: 'Awaiting designated reviewer sign-off.',
            location: target,
            remediation: 'Inspect target manually and update finding status once reviewed.',
          });
          continue;
        }

        if (rule.evaluationMethod === 'Deterministic' || rule.evaluationMethod === 'Hybrid') {
          const detResult = runDeterministicCheck(rule, target, safeCode);
          if (detResult) {
            findings.push(detResult);
            continue;
          }
        }

        semanticQueue.push(rule);
      }

      let aiError: string | null = null;

      if (semanticQueue.length > 0) {
        if (!safeCode.trim()) {
          for (const rule of semanticQueue) {
            findings.push({
              ruleId: rule.id,
              ruleCode: rule.code,
              ruleName: rule.name,
              ruleVersion: rule.version,
              severity: rule.severity,
              evaluationMethod: rule.evaluationMethod,
              result: 'Unable to Evaluate',
              explanation: 'No source code or diff content was supplied for semantic evaluation.',
              evidence: 'Empty target payload.',
              location: target,
              remediation: 'Supply code or pull request diff content and re-run evaluation.',
            });
          }
        } else if (!process.env.GEMINI_API_KEY) {
          aiError =
            'GEMINI_API_KEY is not configured in the server environment. Configure it in Settings > Secrets to run AI-assisted rule evaluations.';
          for (const rule of semanticQueue) {
            findings.push({
              ruleId: rule.id,
              ruleCode: rule.code,
              ruleName: rule.name,
              ruleVersion: rule.version,
              severity: rule.severity,
              evaluationMethod: rule.evaluationMethod,
              result: 'Unable to Evaluate',
              explanation: aiError,
              evidence: 'AI evaluation provider unavailable.',
              location: target,
              remediation: 'Set GEMINI_API_KEY in Settings > Secrets or evaluate manually.',
            });
          }
        } else {
          try {
            const ai = new GoogleGenAI({
              apiKey: process.env.GEMINI_API_KEY,
              httpOptions: {
                headers: {
                  'User-Agent': 'aistudio-build',
                },
              },
            });

            const prompt = `You are Canon's impartial engineering standards evaluator.
Evaluate the submitted artifact for project "${projectName || 'Unknown Project'}" (target: "${target}") strictly against each rule listed below.

RULES TO EVALUATE:
${semanticQueue
  .map(
    (r, idx) =>
      `${idx + 1}. RuleID=${r.id} | Code=${r.code} | Version=${r.version} | Severity=${r.severity} | Method=${r.evaluationMethod}
   Name: ${r.name}
   Description: ${r.description}
   Rationale: ${r.rationale}
   Criteria: ${(r.criteria || []).join('; ') || 'See description'}`
  )
  .join('\n\n')}

SUBMITTED ARTIFACT:
\`\`\`
${safeCode.slice(0, 12000)}
\`\`\`

EVALUATION RULES:
- Return exactly one evaluation item per RuleID above.
- Result MUST be one of: "Pass", "Fail", "Warning", "Not Applicable", "Unable to Evaluate".
- Never return "Pass" if evidence is missing or ambiguous; return "Unable to Evaluate" or "Warning" instead.
- Cite concrete lines or symbols from the submitted artifact in "evidence".
- Provide a calibrated confidence score between 0.0 and 1.0.`;

            const response = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: prompt,
              config: {
                systemInstruction:
                  'You are a strict, evidence-based software governance evaluator. Never invent code that is not present in the submitted artifact.',
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      ruleId: { type: Type.STRING },
                      result: { type: Type.STRING },
                      confidence: { type: Type.NUMBER },
                      explanation: { type: Type.STRING },
                      evidence: { type: Type.STRING },
                      location: { type: Type.STRING },
                      remediation: { type: Type.STRING },
                    },
                    required: [
                      'ruleId',
                      'result',
                      'confidence',
                      'explanation',
                      'evidence',
                      'location',
                      'remediation',
                    ],
                  },
                },
              },
            });

            const raw = (response.text ?? '[]').trim();
            const parsed = JSON.parse(raw) as Array<{
              ruleId: string;
              result: string;
              confidence: number;
              explanation: string;
              evidence: string;
              location: string;
              remediation: string;
            }>;

            const validResults = new Set([
              'Pass',
              'Fail',
              'Warning',
              'Not Applicable',
              'Unable to Evaluate',
            ]);

            for (const rule of semanticQueue) {
              const match = parsed.find((p) => p.ruleId === rule.id);
              if (!match) {
                findings.push({
                  ruleId: rule.id,
                  ruleCode: rule.code,
                  ruleName: rule.name,
                  ruleVersion: rule.version,
                  severity: rule.severity,
                  evaluationMethod: rule.evaluationMethod,
                  result: 'Unable to Evaluate',
                  explanation: 'Evaluator did not return a structured judgment for this rule.',
                  evidence: 'No structured finding produced.',
                  location: target,
                  remediation: 'Re-run evaluation or review manually.',
                });
              } else {
                const normalizedResult = validResults.has(match.result)
                  ? (match.result as EvaluationFindingOutput['result'])
                  : 'Unable to Evaluate';
                const clampedConfidence = Math.max(
                  0,
                  Math.min(1, Number.isFinite(match.confidence) ? match.confidence : 0.75)
                );
                findings.push({
                  ruleId: rule.id,
                  ruleCode: rule.code,
                  ruleName: rule.name,
                  ruleVersion: rule.version,
                  severity: rule.severity,
                  evaluationMethod: rule.evaluationMethod,
                  result: normalizedResult,
                  confidence: Number(clampedConfidence.toFixed(2)),
                  explanation: match.explanation.slice(0, 1400),
                  evidence: match.evidence.slice(0, 1800),
                  location: (match.location || target).slice(0, 180),
                  remediation: match.remediation.slice(0, 1100),
                });
              }
            }
          } catch (err) {
            aiError = err instanceof Error ? err.message : 'AI evaluation request failed.';
            for (const rule of semanticQueue) {
              findings.push({
                ruleId: rule.id,
                ruleCode: rule.code,
                ruleName: rule.name,
                ruleVersion: rule.version,
                severity: rule.severity,
                evaluationMethod: rule.evaluationMethod,
                result: 'Unable to Evaluate',
                explanation: `AI-assisted evaluation error: ${aiError}`,
                evidence: 'Upstream model call did not complete.',
                location: target,
                remediation: 'Check GEMINI_API_KEY configuration or retry evaluation.',
              });
            }
          }
        }
      }

      return res.json({ findings, aiError });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal evaluation engine error.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Canon server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
