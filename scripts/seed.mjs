import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = loadEnv(".env.local");
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secret = env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to .env.local first.");
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const email = "demo@duenorth.app";
const password = "North-demo-2026";

const { data: listed, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
if (listError) fail(listError.message);
const existing = listed.users.find((user) => user.email === email);
if (existing) {
  const { error } = await admin.auth.admin.deleteUser(existing.id);
  if (error) fail(error.message);
}

const { data: created, error: createError } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: "Avery Chen", business_name: "Northwind Studio" },
});
if (createError || !created.user) fail(createError?.message ?? "Could not create the demo user");
const userId = created.user.id;

const { error: profileError } = await admin
  .from("profiles")
  .update({
    full_name: "Avery Chen",
    business_name: "Northwind Studio",
    address_line: "120 Ossington Avenue",
    city: "Toronto",
    province: "ON",
    postal_code: "M6J 2Z5",
    country: "Canada",
    phone: "416-555-0142",
    email,
    tax_number: "123456789RT0001",
    default_tax_code: "hst_on",
    default_tax_ppm: 130000,
    default_currency: "CAD",
    payment_instructions: "E-transfer to avery@northwind.studio and include the invoice number.",
    timezone: "America/Toronto",
    plan: "free",
    subscription_status: "inactive",
    next_invoice_number: 1005,
  })
  .eq("id", userId);
if (profileError) fail(profileError.message);

const companies = await insert("companies", [
  { user_id: userId, name: "Maple Goods Co.", city: "Toronto", province: "ON" },
  { user_id: userId, name: "Lakeshore Dental", city: "Mississauga", province: "ON" },
  { user_id: userId, name: "Harbour & Pine", city: "Montreal", province: "QC" },
  { user_id: userId, name: "Cedar Cup Cafe", city: "Ottawa", province: "ON" },
  { user_id: userId, name: "Aurora School Board", city: "Kingston", province: "ON" },
]);

const contacts = await insert("contacts", [
  { user_id: userId, company_id: companies[0].id, name: "Priya Shah", email: "priya@maplegoods.example", role: "Founder", status: "active" },
  { user_id: userId, company_id: companies[1].id, name: "Dr. Evan Brooks", email: "evan@lakeshore.example", role: "Office manager", status: "overdue" },
  { user_id: userId, company_id: companies[2].id, name: "Camille Fortin", email: "camille@harbourpine.example", role: "Creative director", status: "paid" },
  { user_id: userId, company_id: companies[3].id, name: "Jordan Hale", email: "jordan@cedarcup.example", role: "Owner", status: "lead" },
  { user_id: userId, company_id: companies[4].id, name: "Samir Iqbal", email: "samir@aurora.example", role: "Program lead", status: "active" },
]);

const hst = [{ label: "HST", ppm: 130000 }];
const qst = [
  { label: "GST", ppm: 50000 },
  { label: "QST", ppm: 99750 },
];

const invoices = await insert("invoices", [
  invoice(userId, contacts[0].id, "DN-1001", "maple-goods-demo", "sent", "hst_on", "HST 13% (Ontario)", hst, 10, "Brand guidelines and a simple site header."),
  invoice(userId, contacts[1].id, "DN-1002", "lakeshore-demo", "sent", "hst_on", "HST 13% (Ontario)", hst, -12, "Monthly website care."),
  invoice(userId, contacts[2].id, "DN-1003", "harbour-demo", "paid", "gst_qst", "GST + QST 14.975% (Quebec)", qst, -20, "Packaging illustrations."),
  invoice(userId, contacts[4].id, "DN-1004", "aurora-demo", "draft", "hst_on", "HST 13% (Ontario)", hst, 21, "Workshop outline. Not sent yet."),
]);

await insert("invoice_items", [
  { invoice_id: invoices[0].id, user_id: userId, position: 0, description: "Brand identity", quantity: 1, unit_amount_cents: 240000 },
  { invoice_id: invoices[1].id, user_id: userId, position: 0, description: "Website care, 4 hours", quantity: 4, unit_amount_cents: 21500 },
  { invoice_id: invoices[2].id, user_id: userId, position: 0, description: "Packaging illustrations", quantity: 1, unit_amount_cents: 150000 },
  { invoice_id: invoices[3].id, user_id: userId, position: 0, description: "Half-day workshop", quantity: 1, unit_amount_cents: 64000 },
]);

await admin.from("invoices").update({ paid_at: new Date().toISOString(), sent_at: new Date().toISOString() }).eq("id", invoices[2].id);
await admin.from("invoices").update({ sent_at: new Date().toISOString() }).in("id", [invoices[0].id, invoices[1].id]);

await insert("notes", [
  { user_id: userId, contact_id: contacts[0].id, body: "Priya wants the invoice in her name, not the holding company." },
  { user_id: userId, contact_id: contacts[3].id, body: "Jordan asked for a menu redesign quote. Send a short outline next week." },
]);

await insert("activities", [
  { user_id: userId, contact_id: contacts[0].id, invoice_id: invoices[0].id, kind: "invoice", summary: "Sent DN-1001 to Priya Shah." },
  { user_id: userId, contact_id: contacts[1].id, invoice_id: invoices[1].id, kind: "invoice", summary: "DN-1002 is past due." },
  { user_id: userId, contact_id: contacts[2].id, invoice_id: invoices[2].id, kind: "invoice", summary: "Marked DN-1003 paid." },
  { user_id: userId, contact_id: contacts[3].id, kind: "note", summary: "Lead note: menu redesign quote." },
]);

await insert("follow_ups", [
  { user_id: userId, contact_id: contacts[0].id, invoice_id: invoices[0].id, kind: "invoice", scheduled_for: iso(7), status: "scheduled", subject: "", body: "" },
  { user_id: userId, contact_id: contacts[1].id, invoice_id: invoices[1].id, kind: "invoice", scheduled_for: iso(-1), status: "scheduled", subject: "", body: "" },
  { user_id: userId, contact_id: contacts[3].id, kind: "lead", scheduled_for: iso(1), status: "scheduled", subject: "", body: "" },
]);

console.log("Demo account ready.");
console.log("Email:    demo@duenorth.app");
console.log("Password: North-demo-2026");
console.log("Public invoice: /i/maple-goods-demo");

function invoice(userId, contactId, number, token, status, taxCode, taxLabel, components, dueInDays, notes) {
  return {
    user_id: userId,
    contact_id: contactId,
    number,
    public_token: token,
    status,
    currency: "CAD",
    tax_code: taxCode,
    tax_label: taxLabel,
    tax_components: components,
    issue_date: iso(dueInDays - 14),
    due_date: iso(dueInDays),
    notes,
    auto_remind: false,
  };
}

function iso(offsetDays) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

async function insert(table, rows) {
  const { data, error } = await admin.from(table).insert(rows).select("id");
  if (error) fail(`${table}: ${error.message}`);
  return data;
}

function loadEnv(path) {
  const text = readFileSync(path, "utf8");
  const values = {};
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1).replace(/^"|"$/g, "");
  }
  return values;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
