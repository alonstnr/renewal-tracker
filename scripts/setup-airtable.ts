/**
 * Provisions the Airtable base for the Regulatory Renewal & License Tracker and
 * seeds a small generic/multi-vertical sample dataset.
 *
 * Usage:
 *   1. Put AIRTABLE_API_KEY (a PAT with schema.bases:read/write + data.records:*)
 *      in .env.local. To CREATE a new base, also set AIRTABLE_WORKSPACE_ID.
 *      To (re)seed an EXISTING base, set AIRTABLE_BASE_ID instead.
 *   2. npm run setup:airtable
 *
 * The script is conservative: it creates the base + tables only when they don't
 * already exist, then upserts seed rows by primary-field name so re-runs don't
 * duplicate data.
 */

import { config as loadEnv } from "dotenv";
import { F, TABLES } from "../lib/schema";

loadEnv({ path: ".env.local" });
loadEnv(); // fall back to .env

const API = "https://api.airtable.com/v0";
const META = `${API}/meta`;

const apiKey = process.env.AIRTABLE_API_KEY;
let baseId = process.env.AIRTABLE_BASE_ID;
const workspaceId = process.env.AIRTABLE_WORKSPACE_ID;

if (!apiKey) {
  console.error("✗ AIRTABLE_API_KEY is required. Add it to .env.local.");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${apiKey}`,
  "Content-Type": "application/json",
};

async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`${init?.method ?? "GET"} ${url} → ${res.status}: ${text}`);
  }
  return json as T;
}

// ---- Table definitions (mirror lib/schema.ts) ----

function tableDefs(): any[] {
  return [
    {
      name: TABLES.jurisdictions,
      fields: [
        { name: F.jurisdictions.name, type: "singleLineText" },
        {
          name: F.jurisdictions.level,
          type: "singleSelect",
          options: {
            choices: ["City", "County", "State", "Federal"].map((name) => ({ name })),
          },
        },
        { name: F.jurisdictions.state, type: "singleLineText" },
        // Parent (self-link) is added after creation, once we know the table id.
      ],
    },
    {
      name: TABLES.requirements,
      fields: [
        { name: F.requirements.name, type: "singleLineText" },
        {
          name: F.requirements.category,
          type: "singleSelect",
          options: {
            choices: ["License", "Permit", "Certification", "Filing"].map((name) => ({ name })),
          },
        },
        {
          name: F.requirements.appliesToVertical,
          type: "multipleSelects",
          options: {
            choices: [
              "Specialty Contractors",
              "Outpatient Clinics",
              "Restaurants / Food Service",
              "Financial / Insurance",
              "Logistics",
              "General",
            ].map((name) => ({ name })),
          },
        },
        {
          name: F.requirements.renewalFrequency,
          type: "singleSelect",
          options: {
            choices: ["None", "Monthly", "Quarterly", "Annual", "Biennial"].map((name) => ({
              name,
            })),
          },
        },
        { name: F.requirements.typicalFee, type: "currency", options: { precision: 0, symbol: "$" } },
        { name: F.requirements.leadTimeDays, type: "number", options: { precision: 0 } },
        { name: F.requirements.description, type: "multilineText" },
        { name: F.requirements.sourceUrl, type: "url" },
        {
          name: F.requirements.lastVerified,
          type: "date",
          options: { dateFormat: { name: "iso" } },
        },
        // Jurisdiction link added after Jurisdictions table exists.
      ],
    },
    {
      name: TABLES.businesses,
      fields: [
        { name: F.businesses.name, type: "singleLineText" },
        {
          name: F.businesses.vertical,
          type: "singleSelect",
          options: {
            choices: [
              "Specialty Contractors",
              "Outpatient Clinics",
              "Restaurants / Food Service",
              "Financial / Insurance",
              "Logistics",
              "General",
            ].map((name) => ({ name })),
          },
        },
        { name: F.businesses.state, type: "singleLineText" },
        { name: F.businesses.address, type: "multilineText" },
        { name: F.businesses.contactEmail, type: "email" },
      ],
    },
    {
      name: TABLES.licenses,
      fields: [
        { name: F.licenses.name, type: "singleLineText" },
        { name: F.licenses.licenseNumber, type: "singleLineText" },
        {
          name: F.licenses.status,
          type: "singleSelect",
          options: {
            choices: ["Active", "Pending", "Expired", "Lapsed"].map((name) => ({ name })),
          },
        },
        { name: F.licenses.issueDate, type: "date", options: { dateFormat: { name: "iso" } } },
        { name: F.licenses.nextDueDate, type: "date", options: { dateFormat: { name: "iso" } } },
        { name: F.licenses.assignedTo, type: "singleLineText" },
        { name: F.licenses.notes, type: "multilineText" },
        { name: F.licenses.documents, type: "multipleAttachments" },
        // Business + Requirement links added after those tables exist.
      ],
    },
    {
      name: TABLES.tasks,
      fields: [
        { name: F.tasks.title, type: "singleLineText" },
        { name: F.tasks.dueDate, type: "date", options: { dateFormat: { name: "iso" } } },
        { name: F.tasks.done, type: "checkbox", options: { icon: "check", color: "greenBright" } },
        // License link added after Licenses table exists.
      ],
    },
    {
      name: TABLES.users,
      fields: [
        { name: F.users.email, type: "singleLineText" },
        { name: F.users.name, type: "singleLineText" },
        {
          name: F.users.role,
          type: "singleSelect",
          options: { choices: ["standard", "admin"].map((name) => ({ name })) },
        },
        { name: F.users.googleSub, type: "singleLineText" },
        { name: F.users.lastLogin, type: "date", options: { dateFormat: { name: "iso" } } },
      ],
    },
  ];
}

interface TableMeta {
  id: string;
  name: string;
  fields: { id: string; name: string }[];
}

async function getTables(): Promise<TableMeta[]> {
  const res = await api<{ tables: TableMeta[] }>(`${META}/bases/${baseId}/tables`);
  return res.tables;
}

async function ensureBase(): Promise<void> {
  if (baseId) {
    console.log(`• Using existing base ${baseId}`);
    return;
  }
  if (!workspaceId) {
    console.error(
      "✗ No AIRTABLE_BASE_ID and no AIRTABLE_WORKSPACE_ID. Set one in .env.local:\n" +
        "    - AIRTABLE_WORKSPACE_ID to create a new base, or\n" +
        "    - AIRTABLE_BASE_ID to provision an existing base."
    );
    process.exit(1);
  }
  console.log("• Creating new base 'Regulatory Renewal Tracker'…");
  const created = await api<{ id: string }>(`${META}/bases`, {
    method: "POST",
    body: JSON.stringify({
      name: "Regulatory Renewal Tracker",
      workspaceId,
      // Seed with just the Jurisdictions table; the rest are added below.
      tables: [tableDefs()[0]],
    }),
  });
  baseId = created.id;
  console.log(`  ✓ Created base ${baseId}`);
}

async function ensureTables(): Promise<Record<string, TableMeta>> {
  const defs = tableDefs();
  let existing = await getTables();
  const byName = new Map(existing.map((t) => [t.name, t]));

  for (const def of defs) {
    if (byName.has(def.name)) {
      console.log(`• Table ${def.name} exists`);
      continue;
    }
    console.log(`• Creating table ${def.name}…`);
    await api(`${META}/bases/${baseId}/tables`, {
      method: "POST",
      body: JSON.stringify(def),
    });
  }

  existing = await getTables();
  return Object.fromEntries(existing.map((t) => [t.name, t]));
}

async function ensureField(table: TableMeta, field: any): Promise<void> {
  if (table.fields.some((f) => f.name.toLowerCase() === field.name.toLowerCase())) return;
  console.log(`  • Adding field ${table.name}.${field.name}…`);
  await api(`${META}/bases/${baseId}/tables/${table.id}/fields`, {
    method: "POST",
    body: JSON.stringify(field),
  });
}

async function ensureLinks(tables: Record<string, TableMeta>): Promise<void> {
  // Self link + cross-table links, added once target tables exist.
  await ensureField(tables[TABLES.jurisdictions], {
    name: F.jurisdictions.parent,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.jurisdictions].id },
  });
  await ensureField(tables[TABLES.requirements], {
    name: F.requirements.jurisdiction,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.jurisdictions].id },
  });
  await ensureField(tables[TABLES.licenses], {
    name: F.licenses.business,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.businesses].id },
  });
  await ensureField(tables[TABLES.licenses], {
    name: F.licenses.requirement,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.requirements].id },
  });
  await ensureField(tables[TABLES.tasks], {
    name: F.tasks.license,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.licenses].id },
  });
  await ensureField(tables[TABLES.businesses], {
    name: F.businesses.owner,
    type: "multipleRecordLinks",
    options: { linkedTableId: tables[TABLES.users].id },
  });
}

// ---- Seeding (idempotent by primary field) ----

async function listRecords(tableName: string): Promise<{ id: string; fields: any }[]> {
  const out: { id: string; fields: any }[] = [];
  let offset: string | undefined;
  do {
    const url = new URL(`${API}/${baseId}/${encodeURIComponent(tableName)}`);
    url.searchParams.set("pageSize", "100");
    if (offset) url.searchParams.set("offset", offset);
    const res = await api<{ records: any[]; offset?: string }>(url.toString());
    out.push(...res.records);
    offset = res.offset;
  } while (offset);
  return out;
}

async function createRecords(tableName: string, records: { fields: any }[]): Promise<Map<string, string>> {
  // Returns map of primary-field value → record id.
  const map = new Map<string, string>();
  for (let i = 0; i < records.length; i += 10) {
    const batch = records.slice(i, i + 10);
    const res = await api<{ records: { id: string; fields: any }[] }>(
      `${API}/${baseId}/${encodeURIComponent(tableName)}`,
      { method: "POST", body: JSON.stringify({ records: batch, typecast: true }) }
    );
    for (const r of res.records) {
      const primary = Object.values(r.fields)[0];
      if (typeof primary === "string") map.set(primary, r.id);
    }
  }
  return map;
}

function daysFromNow(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function seed(): Promise<void> {
  const existingReqs = await listRecords(TABLES.requirements);
  if (existingReqs.length > 0) {
    console.log("• Seed data already present (Requirements non-empty) — skipping seed.");
    return;
  }
  console.log("• Seeding sample dataset…");

  // Jurisdictions
  const jMap = await createRecords(TABLES.jurisdictions, [
    { fields: { [F.jurisdictions.name]: "United States (Federal)", [F.jurisdictions.level]: "Federal" } },
    { fields: { [F.jurisdictions.name]: "California (State)", [F.jurisdictions.level]: "State", [F.jurisdictions.state]: "CA" } },
    { fields: { [F.jurisdictions.name]: "Texas (State)", [F.jurisdictions.level]: "State", [F.jurisdictions.state]: "TX" } },
    { fields: { [F.jurisdictions.name]: "City of Austin", [F.jurisdictions.level]: "City", [F.jurisdictions.state]: "TX" } },
    { fields: { [F.jurisdictions.name]: "Los Angeles County", [F.jurisdictions.level]: "County", [F.jurisdictions.state]: "CA" } },
  ]);
  const j = (name: string) => (jMap.get(name) ? [jMap.get(name)!] : []);

  // Requirements (the maintained regulatory dataset)
  const reqMap = await createRecords(TABLES.requirements, [
    {
      fields: {
        [F.requirements.name]: "CA Contractors State License (CSLB)",
        [F.requirements.category]: "License",
        [F.requirements.jurisdiction]: j("California (State)"),
        [F.requirements.appliesToVertical]: ["Specialty Contractors"],
        [F.requirements.renewalFrequency]: "Biennial",
        [F.requirements.typicalFee]: 450,
        [F.requirements.leadTimeDays]: 60,
        [F.requirements.description]: "License to perform construction work in California; renews every 2 years.",
        [F.requirements.sourceUrl]: "https://www.cslb.ca.gov/",
        [F.requirements.lastVerified]: daysFromNow(-20),
      },
    },
    {
      fields: {
        [F.requirements.name]: "Austin Building Permit (per-project)",
        [F.requirements.category]: "Permit",
        [F.requirements.jurisdiction]: j("City of Austin"),
        [F.requirements.appliesToVertical]: ["Specialty Contractors"],
        [F.requirements.renewalFrequency]: "None",
        [F.requirements.typicalFee]: 250,
        [F.requirements.leadTimeDays]: 30,
        [F.requirements.description]: "Permit required before commencing building work within Austin city limits.",
        [F.requirements.sourceUrl]: "https://www.austintexas.gov/department/development-services",
        [F.requirements.lastVerified]: daysFromNow(-10),
      },
    },
    {
      fields: {
        [F.requirements.name]: "CLIA Certificate (Lab)",
        [F.requirements.category]: "Certification",
        [F.requirements.jurisdiction]: j("United States (Federal)"),
        [F.requirements.appliesToVertical]: ["Outpatient Clinics"],
        [F.requirements.renewalFrequency]: "Biennial",
        [F.requirements.typicalFee]: 180,
        [F.requirements.leadTimeDays]: 90,
        [F.requirements.description]: "Clinical Laboratory Improvement Amendments certificate for in-house lab testing.",
        [F.requirements.sourceUrl]: "https://www.cms.gov/medicare/quality/clinical-laboratory-improvement-amendments",
        [F.requirements.lastVerified]: daysFromNow(-45),
      },
    },
    {
      fields: {
        [F.requirements.name]: "LA County Health Permit (Food)",
        [F.requirements.category]: "Permit",
        [F.requirements.jurisdiction]: j("Los Angeles County"),
        [F.requirements.appliesToVertical]: ["Restaurants / Food Service"],
        [F.requirements.renewalFrequency]: "Annual",
        [F.requirements.typicalFee]: 600,
        [F.requirements.leadTimeDays]: 45,
        [F.requirements.description]: "Public health operating permit for food facilities in LA County.",
        [F.requirements.sourceUrl]: "http://publichealth.lacounty.gov/eh/",
        [F.requirements.lastVerified]: daysFromNow(-5),
      },
    },
    {
      fields: {
        [F.requirements.name]: "TX Sales & Use Tax Return",
        [F.requirements.category]: "Filing",
        [F.requirements.jurisdiction]: j("Texas (State)"),
        [F.requirements.appliesToVertical]: ["Restaurants / Food Service", "General"],
        [F.requirements.renewalFrequency]: "Quarterly",
        [F.requirements.typicalFee]: 0,
        [F.requirements.leadTimeDays]: 14,
        [F.requirements.description]: "Recurring state sales & use tax filing for Texas businesses.",
        [F.requirements.sourceUrl]: "https://comptroller.texas.gov/taxes/sales/",
        [F.requirements.lastVerified]: daysFromNow(-2),
      },
    },
    {
      fields: {
        [F.requirements.name]: "Federal DOT Operating Authority (MC)",
        [F.requirements.category]: "License",
        [F.requirements.jurisdiction]: j("United States (Federal)"),
        [F.requirements.appliesToVertical]: ["Logistics"],
        [F.requirements.renewalFrequency]: "Annual",
        [F.requirements.typicalFee]: 300,
        [F.requirements.leadTimeDays]: 30,
        [F.requirements.description]: "Motor carrier operating authority; biennial update + annual fees.",
        [F.requirements.sourceUrl]: "https://www.fmcsa.dot.gov/registration",
        [F.requirements.lastVerified]: daysFromNow(-30),
      },
    },
  ]);

  // Seed the initial admin user (first entry in ADMIN_EMAILS) so the sample data
  // has an owner. Other users self-register on first Google sign-in.
  const adminEmail = (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  let adminUserId: string | undefined;
  if (adminEmail) {
    const userMap = await createRecords(TABLES.users, [
      {
        fields: {
          [F.users.email]: adminEmail,
          [F.users.role]: "admin",
        },
      },
    ]);
    adminUserId = userMap.get(adminEmail);
  } else {
    console.log("  • ADMIN_EMAILS not set — skipping admin user seed; sample data will be unowned.");
  }

  // A sample business + a few licenses with a spread of due dates.
  const bizMap = await createRecords(TABLES.businesses, [
    {
      fields: {
        [F.businesses.name]: "Acme Builders LLC",
        [F.businesses.vertical]: "Specialty Contractors",
        [F.businesses.state]: "CA",
        [F.businesses.address]: "100 Market St, Los Angeles, CA",
        [F.businesses.contactEmail]: "ops@acmebuilders.example",
        ...(adminUserId ? { [F.businesses.owner]: [adminUserId] } : {}),
      },
    },
  ]);
  const acme = bizMap.get("Acme Builders LLC");
  const reqId = (name: string) => (reqMap.get(name) ? [reqMap.get(name)!] : []);

  if (acme) {
    await createRecords(TABLES.licenses, [
      {
        fields: {
          [F.licenses.name]: "Acme — CSLB License",
          [F.licenses.business]: [acme],
          [F.licenses.requirement]: reqId("CA Contractors State License (CSLB)"),
          [F.licenses.licenseNumber]: "CSLB-1029384",
          [F.licenses.status]: "Active",
          [F.licenses.issueDate]: daysFromNow(-700),
          [F.licenses.nextDueDate]: daysFromNow(25), // due-soon (≤30)
          [F.licenses.assignedTo]: "Dana (Office Mgr)",
        },
      },
      {
        fields: {
          [F.licenses.name]: "Acme — LA County Health Permit",
          [F.licenses.business]: [acme],
          [F.licenses.requirement]: reqId("LA County Health Permit (Food)"),
          [F.licenses.licenseNumber]: "LAC-FOOD-55512",
          [F.licenses.status]: "Active",
          [F.licenses.issueDate]: daysFromNow(-360),
          [F.licenses.nextDueDate]: daysFromNow(-8), // overdue
          [F.licenses.assignedTo]: "Dana (Office Mgr)",
        },
      },
      {
        fields: {
          [F.licenses.name]: "Acme — TX Sales Tax Q",
          [F.licenses.business]: [acme],
          [F.licenses.requirement]: reqId("TX Sales & Use Tax Return"),
          [F.licenses.status]: "Pending",
          [F.licenses.nextDueDate]: daysFromNow(75), // due60-90
          [F.licenses.assignedTo]: "Bookkeeper",
        },
      },
    ]);
  }

  console.log("  ✓ Seed complete.");
}

async function main(): Promise<void> {
  await ensureBase();
  const tables = await ensureTables();
  await ensureLinks(tables);
  await seed();

  console.log("\n✅ Airtable is ready.");
  console.log(`   Add this to .env.local:  AIRTABLE_BASE_ID=${baseId}`);
}

main().catch((err) => {
  console.error("\n✗ Setup failed:\n", err.message ?? err);
  process.exit(1);
});
