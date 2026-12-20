import { NextRequest, NextResponse } from "next/server";
import { auditCase, DocumentItem } from "@/lib/auditor";

interface RawDocument {
  id?: unknown;
  doc_id?: unknown;
  docId?: unknown;
  text?: unknown;
  content?: unknown;
  body?: unknown;
}

interface AuditRequestBody {
  case_id?: unknown;
  caseId?: unknown;
  question?: unknown;
  documents?: unknown;
  records?: unknown;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as AuditRequestBody;
    const case_id = String(body.case_id ?? body.caseId ?? "unknown-case");
    const question = typeof body.question === "string" ? body.question : "";
    const rawDocs = body.documents ?? body.records;

    if (!Array.isArray(rawDocs) || rawDocs.length === 0) {
      return NextResponse.json(
        { error: "Invalid request: 'documents' must be a non-empty array." },
        { status: 400 }
      );
    }

    const documents: DocumentItem[] = (rawDocs as RawDocument[])
      .map((doc) => ({
        id: String(doc.id ?? doc.doc_id ?? doc.docId ?? "").trim(),
        text: String(doc.text ?? doc.content ?? doc.body ?? "").trim(),
      }))
      .filter((d) => d.id.length > 0);

    if (documents.length === 0) {
      return NextResponse.json(
        { error: "Invalid request: documents must have valid IDs." },
        { status: 400 }
      );
    }

    const result = await auditCase({ case_id, question, documents });
    if (req.nextUrl.searchParams.get("debug") === "true") {
      return NextResponse.json(result);
    }

    return NextResponse.json({
      decision: result.decision,
      evidence: result.evidence,
    });
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }
}
