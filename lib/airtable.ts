import Airtable, { type FieldSet, type Record as AirtableRecord } from "airtable";
import { F, TABLES } from "./schema";
import type {
  Business,
  ChecklistTask,
  Jurisdiction,
  License,
  LicenseDocument,
  Requirement,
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
