import Airtable, { type FieldSet, type Record as AirtableRecord } from "airtable";
import { F, TABLES, type Role } from "./schema";
import type {
  Business,
  ChecklistTask,
  Jurisdiction,
  License,
  LicenseDocument,
  Requirement,
  User,
} from "./types";

/**
 * Server-only Airtable access layer. Never import this from a Client Component —
 * it reads AIRTABLE_API_KEY and must stay on the server.
 */

let cachedBase: Airtable.Base | null = null;

function getBase(): Airtable.Base {
  if (cachedBase) return cachedBase;

  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  if (!apiKey || !baseId) {
    throw new Error(
      "Missing Airtable config. Set AIRTABLE_API_KEY and AIRTABLE_BASE_ID in .env.local " +
        "(run `npm run setup:airtable` to provision a base)."
    );
  }
  cachedBase = new Airtable({ apiKey }).base(baseId);
  return cachedBase;
}

/** True when env is configured — used by pages to render a friendly setup notice. */
export function isAirtableConfigured(): boolean {
  return Boolean(process.env.AIRTABLE_API_KEY && process.env.AIRTABLE_BASE_ID);
}

// ---------- small helpers ----------

function str(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) return value.length ? String(value[0]) : undefined;
  return String(value);
}

function num(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

function linkIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

/** Escape a value for safe interpolation inside an Airtable filterByFormula string literal. */
function escapeFormulaValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function attachments(value: unknown): LicenseDocument[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((a): a is { id?: string; url: string; filename?: string } =>
      Boolean(a && typeof a === "object" && "url" in a)
    )
    .map((a) => ({ id: a.id, url: a.url, filename: a.filename }));
}

// ---------- mappers ----------

function toJurisdiction(r: AirtableRecord<FieldSet>): Jurisdiction {
  const f = r.fields;
  return {
    id: r.id,
    name: str(f[F.jurisdictions.name]) ?? "(untitled)",
    level: str(f[F.jurisdictions.level]) as Jurisdiction["level"],
    state: str(f[F.jurisdictions.state]),
    parentIds: linkIds(f[F.jurisdictions.parent]),
  };
}

function toRequirement(r: AirtableRecord<FieldSet>): Requirement {
  const f = r.fields;
  return {
    id: r.id,
    name: str(f[F.requirements.name]) ?? "(untitled)",
    category: str(f[F.requirements.category]) as Requirement["category"],
    jurisdictionIds: linkIds(f[F.requirements.jurisdiction]),
    appliesToVertical: Array.isArray(f[F.requirements.appliesToVertical])
      ? (f[F.requirements.appliesToVertical] as string[])
      : [],
    renewalFrequency: str(f[F.requirements.renewalFrequency]) as Requirement["renewalFrequency"],
    typicalFee: num(f[F.requirements.typicalFee]),
    leadTimeDays: num(f[F.requirements.leadTimeDays]),
    description: str(f[F.requirements.description]),
    sourceUrl: str(f[F.requirements.sourceUrl]),
    lastVerified: str(f[F.requirements.lastVerified]),
  };
}

function toBusiness(r: AirtableRecord<FieldSet>): Business {
  const f = r.fields;
  return {
    id: r.id,
    name: str(f[F.businesses.name]) ?? "(untitled)",
    vertical: str(f[F.businesses.vertical]),
    state: str(f[F.businesses.state]),
    address: str(f[F.businesses.address]),
    contactEmail: str(f[F.businesses.contactEmail]),
    ownerIds: linkIds(f[F.businesses.owner]),
  };
}

function toUser(r: AirtableRecord<FieldSet>): User {
  const f = r.fields;
  return {
    id: r.id,
    email: str(f[F.users.email]) ?? "",
    name: str(f[F.users.name]),
    role: (str(f[F.users.role]) as Role) ?? "standard",
    googleSub: str(f[F.users.googleSub]),
    lastLogin: str(f[F.users.lastLogin]),
  };
}

function toLicense(r: AirtableRecord<FieldSet>): License {
  const f = r.fields;
  return {
    id: r.id,
    name: str(f[F.licenses.name]),
    businessIds: linkIds(f[F.licenses.business]),
    requirementIds: linkIds(f[F.licenses.requirement]),
    licenseNumber: str(f[F.licenses.licenseNumber]),
    status: str(f[F.licenses.status]) as License["status"],
    issueDate: str(f[F.licenses.issueDate]),
    nextDueDate: str(f[F.licenses.nextDueDate]),
    assignedTo: str(f[F.licenses.assignedTo]),
    notes: str(f[F.licenses.notes]),
    documents: attachments(f[F.licenses.documents]),
  };
}

function toTask(r: AirtableRecord<FieldSet>): ChecklistTask {
  const f = r.fields;
  return {
    id: r.id,
    title: str(f[F.tasks.title]) ?? "(untitled)",
    licenseIds: linkIds(f[F.tasks.license]),
    dueDate: str(f[F.tasks.dueDate]),
    done: Boolean(f[F.tasks.done]),
  };
}

async function selectAll<T>(
  table: string,
  map: (r: AirtableRecord<FieldSet>) => T,
  options: { sort?: { field: string; direction?: "asc" | "desc" }[]; filterByFormula?: string } = {}
): Promise<T[]> {
  const rows = await getBase()(table).select({ pageSize: 100, ...options }).all();
  return rows.map(map);
}

// ---------- Jurisdictions ----------

export const jurisdictions = {
  list: () =>
    selectAll(TABLES.jurisdictions, toJurisdiction, {
      sort: [{ field: F.jurisdictions.name }],
    }),
};

// ---------- Users (auth) ----------

/** Emails that should always be treated as admins (comma-separated env var). */
function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export const users = {
  async getByEmail(email: string): Promise<User | null> {
    const rows = await getBase()(TABLES.users)
      .select({
        maxRecords: 1,
        filterByFormula: `LOWER({${F.users.email}}) = '${escapeFormulaValue(email.toLowerCase())}'`,
      })
      .all();
    return rows[0] ? toUser(rows[0]) : null;
  },

  /**
   * Find-or-create the user for a Google sign-in. Promotes to admin when the email
   * is listed in ADMIN_EMAILS, and refreshes name / last-login. Returns the stored user.
   */
  async upsert(input: { email: string; name?: string; sub?: string }): Promise<User> {
    const email = input.email;
    const isAdmin = adminEmails().has(email.toLowerCase());
    const existing = await this.getByEmail(email);
    const now = new Date().toISOString().slice(0, 10);

    if (existing) {
      const patch: FieldSet = { [F.users.lastLogin]: now };
      if (input.name && input.name !== existing.name) patch[F.users.name] = input.name;
      if (input.sub && input.sub !== existing.googleSub) patch[F.users.googleSub] = input.sub;
      // Promote (never auto-demote) based on the admin allowlist.
      if (isAdmin && existing.role !== "admin") patch[F.users.role] = "admin";
      const updated = await getBase()(TABLES.users).update([{ id: existing.id, fields: patch }]);
      return toUser(updated[0]);
    }

    const created = await getBase()(TABLES.users).create([
      {
        fields: {
          [F.users.email]: email,
          [F.users.name]: input.name ?? "",
          [F.users.role]: isAdmin ? "admin" : "standard",
          [F.users.googleSub]: input.sub ?? "",
          [F.users.lastLogin]: now,
        },
      },
    ]);
    return toUser(created[0]);
  },
};

// ---------- Requirements (the regulatory dataset) ----------

export const requirements = {
  list: () =>
    selectAll(TABLES.requirements, toRequirement, {
      sort: [{ field: F.requirements.name }],
    }),

  async get(id: string): Promise<Requirement | null> {
    try {
      const r = await getBase()(TABLES.requirements).find(id);
      return toRequirement(r);
    } catch {
      return null;
    }
  },

  async create(input: Partial<Requirement>): Promise<Requirement> {
    const created = await getBase()(TABLES.requirements).create([
      { fields: requirementFields(input) },
    ]);
    return toRequirement(created[0]);
  },

  async update(id: string, input: Partial<Requirement>): Promise<Requirement> {
    const updated = await getBase()(TABLES.requirements).update([
      { id, fields: requirementFields(input) },
    ]);
    return toRequirement(updated[0]);
  },

  async remove(id: string): Promise<void> {
    await getBase()(TABLES.requirements).destroy([id]);
  },
};

function requirementFields(input: Partial<Requirement>): FieldSet {
  const fields: FieldSet = {};
  if (input.name !== undefined) fields[F.requirements.name] = input.name;
  if (input.category !== undefined) fields[F.requirements.category] = input.category;
  if (input.jurisdictionIds !== undefined)
    fields[F.requirements.jurisdiction] = input.jurisdictionIds;
  if (input.appliesToVertical !== undefined)
    fields[F.requirements.appliesToVertical] = input.appliesToVertical;
  if (input.renewalFrequency !== undefined)
    fields[F.requirements.renewalFrequency] = input.renewalFrequency;
  if (input.typicalFee !== undefined) fields[F.requirements.typicalFee] = input.typicalFee;
  if (input.leadTimeDays !== undefined) fields[F.requirements.leadTimeDays] = input.leadTimeDays;
  if (input.description !== undefined) fields[F.requirements.description] = input.description;
  if (input.sourceUrl !== undefined) fields[F.requirements.sourceUrl] = input.sourceUrl;
  if (input.lastVerified !== undefined) fields[F.requirements.lastVerified] = input.lastVerified;
  return fields;
}

// ---------- Businesses ----------

export const businesses = {
  list: () =>
    selectAll(TABLES.businesses, toBusiness, { sort: [{ field: F.businesses.name }] }),

  /** Businesses owned by a given user (matched on the Owner link's email). */
  listForOwner: (email: string) =>
    selectAll(TABLES.businesses, toBusiness, {
      sort: [{ field: F.businesses.name }],
      filterByFormula: `{${F.businesses.owner}} = '${escapeFormulaValue(email)}'`,
    }),

  async get(id: string): Promise<Business | null> {
    try {
      return toBusiness(await getBase()(TABLES.businesses).find(id));
    } catch {
      return null;
    }
  },

  async create(input: Partial<Business>): Promise<Business> {
    const created = await getBase()(TABLES.businesses).create([
      { fields: businessFields(input) },
    ]);
    return toBusiness(created[0]);
  },

  async update(id: string, input: Partial<Business>): Promise<Business> {
    const updated = await getBase()(TABLES.businesses).update([
      { id, fields: businessFields(input) },
    ]);
    return toBusiness(updated[0]);
  },

  async remove(id: string): Promise<void> {
    await getBase()(TABLES.businesses).destroy([id]);
  },
};

function businessFields(input: Partial<Business>): FieldSet {
  const fields: FieldSet = {};
  if (input.name !== undefined) fields[F.businesses.name] = input.name;
  if (input.vertical !== undefined) fields[F.businesses.vertical] = input.vertical;
  if (input.state !== undefined) fields[F.businesses.state] = input.state;
  if (input.address !== undefined) fields[F.businesses.address] = input.address;
  if (input.contactEmail !== undefined) fields[F.businesses.contactEmail] = input.contactEmail;
  if (input.ownerIds !== undefined) fields[F.businesses.owner] = input.ownerIds;
  return fields;
}

// ---------- Licenses ----------

export const licenses = {
  list: () =>
    selectAll(TABLES.licenses, toLicense, {
      sort: [{ field: F.licenses.nextDueDate, direction: "asc" }],
    }),

  async get(id: string): Promise<License | null> {
    try {
      return toLicense(await getBase()(TABLES.licenses).find(id));
    } catch {
      return null;
    }
  },

  async listForBusiness(businessId: string): Promise<License[]> {
    const all = await this.list();
    return all.filter((l) => l.businessIds.includes(businessId));
  },

  async create(input: Partial<License>): Promise<License> {
    const created = await getBase()(TABLES.licenses).create([{ fields: licenseFields(input) }]);
    return toLicense(created[0]);
  },

  async update(id: string, input: Partial<License>): Promise<License> {
    const updated = await getBase()(TABLES.licenses).update([
      { id, fields: licenseFields(input) },
    ]);
    return toLicense(updated[0]);
  },

  async remove(id: string): Promise<void> {
    await getBase()(TABLES.licenses).destroy([id]);
  },
};

function licenseFields(input: Partial<License>): FieldSet {
  const fields: FieldSet = {};
  if (input.businessIds !== undefined) fields[F.licenses.business] = input.businessIds;
  if (input.requirementIds !== undefined) fields[F.licenses.requirement] = input.requirementIds;
  if (input.licenseNumber !== undefined) fields[F.licenses.licenseNumber] = input.licenseNumber;
  if (input.status !== undefined) fields[F.licenses.status] = input.status;
  if (input.issueDate !== undefined) fields[F.licenses.issueDate] = input.issueDate || (null as never);
  if (input.nextDueDate !== undefined)
    fields[F.licenses.nextDueDate] = input.nextDueDate || (null as never);
  if (input.assignedTo !== undefined) fields[F.licenses.assignedTo] = input.assignedTo;
  if (input.notes !== undefined) fields[F.licenses.notes] = input.notes;
  return fields;
}

// ---------- Tasks (renewal checklist) ----------

export const tasks = {
  async listForLicense(licenseId: string): Promise<ChecklistTask[]> {
    const all = await selectAll(TABLES.tasks, toTask, {
      sort: [{ field: F.tasks.dueDate, direction: "asc" }],
    });
    return all.filter((t) => t.licenseIds.includes(licenseId));
  },

  async create(input: Partial<ChecklistTask>): Promise<ChecklistTask> {
    const created = await getBase()(TABLES.tasks).create([{ fields: taskFields(input) }]);
    return toTask(created[0]);
  },

  async update(id: string, input: Partial<ChecklistTask>): Promise<ChecklistTask> {
    const updated = await getBase()(TABLES.tasks).update([{ id, fields: taskFields(input) }]);
    return toTask(updated[0]);
  },

  async remove(id: string): Promise<void> {
    await getBase()(TABLES.tasks).destroy([id]);
  },
};

function taskFields(input: Partial<ChecklistTask>): FieldSet {
  const fields: FieldSet = {};
  if (input.title !== undefined) fields[F.tasks.title] = input.title;
  if (input.licenseIds !== undefined) fields[F.tasks.license] = input.licenseIds;
  if (input.dueDate !== undefined) fields[F.tasks.dueDate] = input.dueDate || (null as never);
  if (input.done !== undefined) fields[F.tasks.done] = input.done;
  return fields;
}

// ---------- Cross-table helpers used by the dashboard / detail views ----------

export interface EnrichedLicense extends License {
  businessName?: string;
  requirementName?: string;
  requirementCategory?: string;
}

/** Joins licenses to their business + requirement names in one pass. */
export async function listEnrichedLicenses(): Promise<EnrichedLicense[]> {
  const [lics, bizList, reqList] = await Promise.all([
    licenses.list(),
    businesses.list(),
    requirements.list(),
  ]);
  const bizById = new Map(bizList.map((b) => [b.id, b]));
  const reqById = new Map(reqList.map((r) => [r.id, r]));
  return lics.map((l) => ({
    ...l,
    businessName: l.businessIds.map((id) => bizById.get(id)?.name).filter(Boolean).join(", "),
    requirementName: l.requirementIds.map((id) => reqById.get(id)?.name).filter(Boolean).join(", "),
    requirementCategory: l.requirementIds
      .map((id) => reqById.get(id)?.category)
      .filter(Boolean)
      .join(", "),
  }));
}

// ---------- Per-user scoping ----------
//
// Ownership is anchored on Businesses (the Owner link → Users). Licenses and Tasks
// inherit ownership through their parent business. Admins are superusers and bypass
// every scope check.

export interface OwnerCtx {
  email: string;
  role: Role;
  /** Airtable Users record id — used to set the Owner link on new businesses. */
  uid: string;
}

const isAdmin = (ctx: OwnerCtx) => ctx.role === "admin";

/** Businesses visible to the current user: all for admins, owned-only otherwise. */
export function listBusinessesScoped(ctx: OwnerCtx): Promise<Business[]> {
  return isAdmin(ctx) ? businesses.list() : businesses.listForOwner(ctx.email);
}

/** Enriched licenses visible to the current user (admin → all; else only on owned businesses). */
export async function listEnrichedLicensesScoped(ctx: OwnerCtx): Promise<EnrichedLicense[]> {
  const all = await listEnrichedLicenses();
  if (isAdmin(ctx)) return all;
  const owned = new Set((await businesses.listForOwner(ctx.email)).map((b) => b.id));
  return all.filter((l) => l.businessIds.some((id) => owned.has(id)));
}

/** True when the user owns the business (admins always pass). */
export async function canAccessBusiness(business: Business, ctx: OwnerCtx): Promise<boolean> {
  if (isAdmin(ctx)) return true;
  const owned = new Set((await businesses.listForOwner(ctx.email)).map((b) => b.id));
  return business.ownerIds.some((id) => owned.has(id)) || owned.has(business.id);
}

/** True when the user owns at least one of the given businesses (admins always pass). */
export async function canAccessBusinessIds(businessIds: string[], ctx: OwnerCtx): Promise<boolean> {
  if (isAdmin(ctx)) return true;
  const owned = new Set((await businesses.listForOwner(ctx.email)).map((b) => b.id));
  return businessIds.some((id) => owned.has(id));
}

/** True when the user owns the license (via its business). */
export async function canAccessLicense(license: License, ctx: OwnerCtx): Promise<boolean> {
  return canAccessBusinessIds(license.businessIds, ctx);
}

/** True when the user owns the license referenced by a license id. */
export async function canAccessLicenseId(licenseId: string, ctx: OwnerCtx): Promise<boolean> {
  if (isAdmin(ctx)) return true;
  const license = await licenses.get(licenseId);
  if (!license) return false;
  return canAccessLicense(license, ctx);
}

/** True when the user owns the task (via its license → business). */
export async function canAccessTaskId(taskId: string, ctx: OwnerCtx): Promise<boolean> {
  if (isAdmin(ctx)) return true;
  try {
    const rec = await getBase()(TABLES.tasks).find(taskId);
    const task = toTask(rec);
    for (const licenseId of task.licenseIds) {
      if (await canAccessLicenseId(licenseId, ctx)) return true;
    }
    return false;
  } catch {
    return false;
  }
}
