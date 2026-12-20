import { AuditInput } from "./auditor";

export interface TestCase extends AuditInput {
  label: string;
  expectedDecision: "eligible" | "ineligible" | "insufficient_info";
  expectedEvidence: string[];
}

export const TEST_CASES: TestCase[] = [
  {
    label: "Nexa Demo Case",
    case_id: "demo-nexa",
    question: "Does Asha qualify for the Nexa campus placement drive?",
    documents: [
      { id: "D1", text: "Final Policy - Nexa Drive: Requires a CGPA of at least 7.0 and zero active backlogs." },
      { id: "D2", text: "Draft Policy - Nexa Drive: Proposal requires 7.5 CGPA and zero backlogs." },
      { id: "D3", text: "Official Transcript: Asha has a verified CGPA of 7.2." },
      { id: "D4", text: "WhatsApp Forward: Someone heard Nexa raised the cutoff to 8.0." },
      { id: "D5", text: "Official Academic Record: Asha has zero active backlogs." },
    ],
    expectedDecision: "eligible",
    expectedEvidence: ["D1", "D3", "D5"],
  },
  {
    label: "Official Correction Override",
    case_id: "case-correction",
    question: "Does Rohan qualify for the Orion Systems drive?",
    documents: [
      { id: "D1", text: "Final Policy - Orion Systems: Minimum 7.0 CGPA and no active backlogs." },
      { id: "D2", text: "Earlier Transcript: Rohan has a CGPA of 6.8." },
      { id: "D3", text: "Official Correction (Registrar): Rohan's re-evaluation updated his CGPA to 7.3." },
      { id: "D4", text: "Official Academic Record: Rohan has 0 active backlogs." },
    ],
    expectedDecision: "eligible",
    expectedEvidence: ["D1", "D3", "D4"],
  },
  {
    label: "Single Proven Disqualifier",
    case_id: "case-disqualifier",
    question: "Does Meera qualify for the Nova Corp drive?",
    documents: [
      { id: "D1", text: "Final Policy - Nova Corp: Minimum 6.5 CGPA and zero active backlogs." },
      { id: "D2", text: "Official Transcript: Meera has a CGPA of 8.6." },
      { id: "D3", text: "Official Academic Record: Meera currently has 1 active backlog." },
    ],
    expectedDecision: "ineligible",
    expectedEvidence: ["D1", "D3"],
  },
  {
    label: "Equal-Authority Conflict",
    case_id: "case-conflict",
    question: "Does Kabir qualify for the Vertex Labs drive?",
    documents: [
      { id: "D1", text: "Final Policy - Vertex Labs: Requires at least 7.5 CGPA." },
      { id: "D2", text: "Official Exam Cell Record: Kabir has a CGPA of 7.6." },
      { id: "D3", text: "Official Registrar Transcript: Kabir has a CGPA of 7.1." },
    ],
    expectedDecision: "insufficient_info",
    expectedEvidence: ["D1", "D2", "D3"],
  },
  {
    label: "Missing Evidence",
    case_id: "case-missing",
    question: "Does Priya qualify for the Zenith AI drive?",
    documents: [
      { id: "D1", text: "Final Policy - Zenith AI: Requires 7.0 CGPA and zero active backlogs." },
      { id: "D2", text: "Official Transcript: Priya has a CGPA of 8.1." },
      { id: "D3", text: "Unverified Chat: Priya probably cleared all her backlogs." },
    ],
    expectedDecision: "insufficient_info",
    expectedEvidence: ["D1"],
  },
  {
    label: "Draft Ignored + Noise",
    case_id: "case-noise",
    question: "Does Vikram qualify for the Pulse Tech drive?",
    documents: [
      { id: "D1", text: "Draft Policy - Pulse Tech: Requires 8.5 CGPA." },
      { id: "D2", text: "Final Policy - Pulse Tech: Requires 7.0 CGPA and zero active backlogs." },
      { id: "D3", text: "Official Transcript: Vikram has a 7.4 CGPA." },
      { id: "D4", text: "Official Record: Vikram has zero active backlogs." },
      { id: "D5", text: "Canteen Notice: Closed on Sunday." },
    ],
    expectedDecision: "eligible",
    expectedEvidence: ["D2", "D3", "D4"],
  },
];

export function scoreResult(
  submittedDecision: string,
  submittedEvidence: string[],
  expectedDecision: string,
  expectedEvidence: string[]
) {
  const decisionPts = submittedDecision === expectedDecision ? 40 : 0;
  const expectedSet = new Set(expectedEvidence);
  const matching = submittedEvidence.filter((id) => expectedSet.has(id)).length;
  const denom = submittedEvidence.length + expectedEvidence.length;
  const evidencePts = denom > 0 ? (120 * matching) / denom : 0;
  return {
    decisionPts,
    evidencePts: Math.round(evidencePts * 10) / 10,
    total: Math.round((decisionPts + evidencePts) * 10) / 10,
  };
}
