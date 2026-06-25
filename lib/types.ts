import type {
  JurisdictionLevel,
  LicenseStatus,
  RenewalFrequency,
  RequirementCategory,
} from "./schema";

/** All records carry the Airtable record id. */
export interface BaseRecord {
  id: string;
}

export interface Jurisdiction extends BaseRecord {
  name: string;
  level?: JurisdictionLevel;
  state?: string;
  parentIds: string[];
}

export interface Requirement extends BaseRecord {
  name: string;
  category?: RequirementCategory;
  jurisdictionIds: string[];
  jurisdictionName?: string;
  appliesToVertical: string[];
  renewalFrequency?: RenewalFrequency;
  typicalFee?: number;
  leadTimeDays?: number;
  description?: string;
  sourceUrl?: string;
  lastVerified?: string;
}

export interface Business extends BaseRecord {
  name: string;
  vertical?: string;
  state?: string;
  address?: string;
  contactEmail?: string;
}

export interface LicenseDocument {
  id?: string;
  url: string;
  filename?: string;
}

export interface License extends BaseRecord {
  name?: string;
  businessIds: string[];
  businessName?: string;
  requirementIds: string[];
  requirementName?: string;
  licenseNumber?: string;
  status?: LicenseStatus;
  issueDate?: string;
  nextDueDate?: string;
  assignedTo?: string;
  notes?: string;
  documents: LicenseDocument[];
}

export interface ChecklistTask extends BaseRecord {
  title: string;
  licenseIds: string[];
  dueDate?: string;
  done: boolean;
}
