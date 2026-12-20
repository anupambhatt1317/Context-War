# AI-Usage Log (Context War)

## 1. Architecture & Master Prompt
Designed a Next.js (App Router) application implementing `POST /api/context-war` with:
- Structured LLM auditing (authority hierarchy: final policy > draft, official correction > earlier record).
- Hard post-processing validator enforcing 1–5 distinct, valid document IDs.
- Interactive judge dashboard with 6 edge-case presets and live scoring simulator.

## 2. Core System Prompt (`lib/auditor.ts`)
Used zero-temperature JSON-mode prompting enforcing minimal evidence selection to maximize the competition formula: `120 * matching_IDs / (submitted_count + expected_count)`.

## 3. Iterations & Fixes
- Added flexible input parsing (`case_id`/`caseId`, `documents`/`records`, `text`/`content`) in `app/api/context-war/route.ts`.
- Added deterministic fallback engine when API keys are absent so the live deployment never crashes.
