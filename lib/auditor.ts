export interface DocumentItem {
  id: string;
  text: string;
}

export interface AuditInput {
  case_id: string;
  question: string;
  documents: DocumentItem[];
}

export interface AuditResult {
  decision: "eligible" | "ineligible" | "insufficient_info";
  evidence: string[];
  reasoning?: string;
  ignored?: string[];
  usedFallback?: boolean;
}

const SYSTEM_PROMPT = `You are an expert Campus Placement Eligibility Auditor for "Context War".
Given a question and up to 30 short documents (each with an ID), determine whether the student qualifies.

RULES (STRICT):
1. AUTHORITY HIERARCHY:
   - A FINAL policy replaces any DRAFT or older policy.
   - An OFFICIAL CORRECTION replaces the earlier record for that same fact.
   - Ignore unofficial messages, rumors, student forwards, chats, and unrelated docs.
2. DECISION LOGIC:
   - "ineligible": If even ONE proven disqualifier violates the active final policy.
   - "insufficient_info": If a required criterion is completely missing from official records OR two equal-authority official records directly conflict with no official correction resolving them.
   - "eligible": If ALL criteria of the active final policy are explicitly satisfied by official/corrected records.
3. MINIMAL EVIDENCE SELECTION (CRITICAL FOR SCORING):
   - Return 1 to 5 DISTINCT document IDs from the input ONLY.
   - Choose the SMALLEST set of doc IDs that completely proves your answer.
   - For "eligible": active final policy ID(s) + exact official/corrected records proving each requirement. NEVER include drafts, superseded records, or noise.
   - For "ineligible": active final policy ID + the single proven disqualifying record ID.
   - For "insufficient_info": active final policy ID + conflicting official record IDs (if any).
4. OUTPUT FORMAT:
   Return strictly valid JSON with NO markdown fences:
   {
     "reasoning": "Brief step-by-step audit of authority and facts.",
     "decision": "eligible",
     "evidence": ["D1", "D3", "D5"],
     "ignored": ["D2"]
   }`;

function enforceValidator(
  rawDecision: string,
  rawEvidence: string[],
  validIds: Set<string>,
  orderedIds: string[]
): { decision: "eligible" | "ineligible" | "insufficient_info"; evidence: string[] } {
  const allowedDecisions = new Set(["eligible", "ineligible", "insufficient_info"]);
  const decision = allowedDecisions.has(rawDecision)
    ? (rawDecision as "eligible" | "ineligible" | "insufficient_info")
    : "insufficient_info";

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const id of Array.isArray(rawEvidence) ? rawEvidence : []) {
    const trimmed = String(id).trim();
    if (validIds.has(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
    }
    if (cleaned.length === 5) break;
  }

  if (cleaned.length === 0 && orderedIds.length > 0) {
    cleaned.push(orderedIds[0]);
  }

  return { decision, evidence: cleaned };
}

function fallbackAudit(input: AuditInput): AuditResult {
  const validIds = new Set(input.documents.map((d) => d.id));
  const orderedIds = input.documents.map((d) => d.id);

  const policyDoc = input.documents.find(
    (d) => /\bfinal\b/i.test(d.text) && /\bpolicy\b/i.test(d.text) && !/\bdraft\b/i.test(d.text)
  );
  let evidence = policyDoc ? [policyDoc.id] : orderedIds.length > 0 ? [orderedIds[0]] : [];
  const unofficial = /\bdraft\b|\brumor\b|\bwhatsapp\b|\bforward\b|\bchat\b|\bcanteen\b/i;
  const officialDocs = input.documents.filter(
    (d) => d.id !== (policyDoc?.id ?? "") && !unofficial.test(d.text)
  );

  const policyText = policyDoc?.text ?? "";
  const cgpaPolicy = policyText.match(/(?:minimum|at least|requires?)\s+(?:a\s+)?(?:CGPA\s+(?:of\s+)?)?(\d+(?:\.\d+)?)\s*CGPA/i)
    ?? policyText.match(/CGPA\s+(?:of\s+)?(?:at least\s+)?(\d+(?:\.\d+)?)/i);
  const minimumCgpa = cgpaPolicy ? Number(cgpaPolicy[1]) : null;
  const requiresNoBacklogs = /\b(?:zero|no)\s+(?:active\s+)?backlogs\b/i.test(policyText);

  const correctionDocs = officialDocs.filter((d) => /\bofficial correction\b/i.test(d.text));
  const cgpaDocs = officialDocs.filter((d) => /\bcgpa\b/i.test(d.text));
  const resolvedCgpaDocs = correctionDocs.length > 0
    ? cgpaDocs.filter((d) => /\bofficial correction\b/i.test(d.text))
    : cgpaDocs;
  const cgpaValues = resolvedCgpaDocs
    .map((d) => {
      const match =
        d.text.match(/CGPA\s+(?:of\s+|to\s+)?(\d+(?:\.\d+)?)/i)
        ?? d.text.match(/(\d+(?:\.\d+)?)\s+CGPA/i);
      return { id: d.id, value: match?.[1] };
    })
    .filter((item): item is { id: string; value: string } => Boolean(item.value))
    .map((item) => ({ id: item.id, value: Number(item.value) }));

  let decision: "eligible" | "ineligible" | "insufficient_info" = "eligible";
  let reasoning = "Deterministic fallback audit used.";

  if (minimumCgpa !== null) {
    const uniqueCgpaValues = [...new Set(cgpaValues.map((item) => item.value))];
    if (uniqueCgpaValues.length > 1) {
      decision = "insufficient_info";
      reasoning = "Two equal-authority official CGPA records conflict.";
      const conflictingIds = cgpaValues.map((item) => item.id);
      evidence.push(...conflictingIds);
    } else if (cgpaValues.length > 0) {
      if (cgpaValues.every((item) => item.value < minimumCgpa)) {
        decision = "ineligible";
        reasoning = "A proven official record violates the active CGPA policy.";
        evidence.push(...cgpaValues.map((item) => item.id));
      } else {
        evidence.push(...cgpaValues.map((item) => item.id));
      }
    } else {
      decision = "insufficient_info";
      reasoning = "The required CGPA record is missing.";
      evidence = evidence.slice(0, 1);
    }
  }

  if (decision !== "insufficient_info" && requiresNoBacklogs) {
    const backlogDocs = officialDocs.filter((d) => /\bbacklog/i.test(d.text));
    const positiveBacklogDoc = backlogDocs.find((d) => {
      const count = d.text.match(/(\d+)\s+(?:active\s+)?backlogs?/i);
      return count ? Number(count[1]) > 0 : /\b(?:has|has a|currently has)\s+(?:an?\s+)?\d+\s+active backlog/i.test(d.text);
    });
    const zeroBacklogDoc = backlogDocs.find((d) => /\b(?:zero|0|no)\s+(?:active\s+)?backlogs?\b/i.test(d.text));

    if (positiveBacklogDoc) {
      decision = "ineligible";
      reasoning = "A proven official record shows an active backlog.";
      evidence = [...new Set([evidence[0], positiveBacklogDoc.id])];
    } else if (zeroBacklogDoc) {
      evidence.push(zeroBacklogDoc.id);
    } else {
      decision = "insufficient_info";
      reasoning = "The required active-backlog record is missing.";
      evidence = evidence.slice(0, 1);
    }
  }

  const distinctEvidence = [...new Set(evidence)].slice(0, 5);
  const validated = enforceValidator(decision, distinctEvidence, validIds, orderedIds);
  return {
    ...validated,
    reasoning: `${reasoning} Fallback heuristic used (set GEMINI_API_KEY or OPENAI_API_KEY in .env.local for LLM reasoning).`,
    ignored: orderedIds.filter((id) => !validated.evidence.includes(id)),
    usedFallback: true,
  };
}

export async function auditCase(input: AuditInput): Promise<AuditResult> {
  const validIds = new Set(input.documents.map((d) => d.id));
  const orderedIds = input.documents.map((d) => d.id);
  const userPrompt = JSON.stringify(
    { case_id: input.case_id, question: input.question, documents: input.documents },
    null,
    2
  );

  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  try {
    let rawJsonText = "";

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          }),
        }
      );
      const data = await res.json();
      rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      const data = await res.json();
      rawJsonText = data?.choices?.[0]?.message?.content || "";
    } else {
      return fallbackAudit(input);
    }

    const parsed = JSON.parse(rawJsonText.replace(/```json|```/g, "").trim());
    const validated = enforceValidator(parsed.decision, parsed.evidence, validIds, orderedIds);

    return {
      ...validated,
      reasoning: parsed.reasoning || "",
      ignored: Array.isArray(parsed.ignored)
        ? parsed.ignored.filter((id: string) => validIds.has(id))
        : orderedIds.filter((id) => !validated.evidence.includes(id)),
      usedFallback: false,
    };
  } catch {
    return fallbackAudit(input);
  }
}
