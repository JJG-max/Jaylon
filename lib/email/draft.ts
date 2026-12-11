import { firstName, formatDate, formatMoney } from "@/lib/format"

export type DraftInput = {
  kind: "invoice" | "lead"
  clientName: string
  businessName: string
  senderName: string
  invoiceNumber?: string
  amount?: string
  dueDate?: string
  invoiceUrl?: string
  currency?: string
  totalCents?: number
}

export function templateFollowUp(input: DraftInput): { subject: string; body: string } {
  const name = firstName(input.clientName)
  const business = input.businessName || "my studio"
  const sender = input.senderName || business
  const amount =
    input.amount ??
    (input.totalCents != null ? formatMoney(input.totalCents, input.currency ?? "CAD") : "the invoice")

  if (input.kind === "lead") {
    return {
      subject: `Following up from ${business}`,
      body: `Hi ${name},\n\nI wanted to follow up and see if you still wanted to move ahead. Happy to send a short outline whenever it is useful.\n\nThank you,\n${sender}\n${business}`,
    }
  }

  const due = input.dueDate ? formatDate(input.dueDate) : "the due date"
  const link = input.invoiceUrl ? `\n\nYou can view it here: ${input.invoiceUrl}` : ""
  return {
    subject: `Invoice ${input.invoiceNumber ?? ""} from ${business}`.replace(/\s+/g, " ").trim(),
    body: `Hi ${name},\n\nJust a friendly note that invoice ${input.invoiceNumber ?? ""} for ${amount} is outstanding (due ${due}).${link}\n\nThank you,\n${sender}\n${business}`,
  }
}

export async function draftFollowUp(
  input: DraftInput & { allowAi: boolean },
): Promise<{ subject: string; body: string; source: "llm" | "template"; note?: string }> {
  const template = templateFollowUp(input)
  if (!input.allowAi) {
    return {
      ...template,
      source: "template",
      note: "AI wording is included with Pro. This is a ready-to-edit template.",
    }
  }

  const apiKey = process.env.LLM_API_KEY
  if (!apiKey) {
    return {
      ...template,
      source: "template",
      note: "No AI key is set, so this is the standard template. Add LLM_API_KEY when you want generated wording.",
    }
  }

  const base = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "")
  const model = process.env.LLM_MODEL || "gpt-4o-mini"

  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content:
              "You write short, polite follow-up emails for a Canadian freelancer. No guilt and no legal threats. Reply with JSON only: {\"subject\":\"...\",\"body\":\"...\"}. The body is plain text with line breaks.",
          },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok) throw new Error(`LLM request failed (${response.status})`)
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = payload.choices?.[0]?.message?.content ?? ""
    const parsed = parseDraftJson(content)
    if (!parsed) throw new Error("The model did not return a subject and body")
    return { ...parsed, source: "llm" }
  } catch {
    return {
      ...template,
      source: "template",
      note: "The AI draft did not come back, so this is the standard template. You can edit it before sending.",
    }
  }
}

function parseDraftJson(content: string): { subject: string; body: string } | null {
  const fenced = content.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()
  const start = fenced.indexOf("{")
  const end = fenced.lastIndexOf("}")
  if (start === -1 || end === -1) return null
  try {
    const value = JSON.parse(fenced.slice(start, end + 1)) as { subject?: unknown; body?: unknown }
    if (typeof value.subject !== "string" || typeof value.body !== "string") return null
    if (!value.subject.trim() || !value.body.trim()) return null
    return { subject: value.subject.trim(), body: value.body.trim() }
  } catch {
    return null
  }
}
