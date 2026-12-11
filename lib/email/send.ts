import "server-only"

export async function sendTransactionalEmail(input: {
  to: string
  subject: string
  text: string
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!apiKey || !from) {
    return {
      ok: false,
      error: "Email is not connected yet. Add RESEND_API_KEY and EMAIL_FROM, or use Open in email app.",
    }
  }
  if (!input.to) {
    return { ok: false, error: "This client has no email address yet." }
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
    }),
  })

  if (!response.ok) {
    return { ok: false, error: "The email provider did not accept that message. Check EMAIL_FROM and the recipient." }
  }
  const payload = (await response.json()) as { id?: string }
  return { ok: true, id: payload.id ?? "sent" }
}
