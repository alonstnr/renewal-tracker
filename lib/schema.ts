/**
 * Single source of truth for the Airtable schema (table + field names).
 *
 * Both the running app (lib/airtable.ts) and the provisioning script
 * (scripts/setup-airtable.ts) import from here so the database and the code
 * can never drift apart. The app addresses tables/fields by NAME, so these
 * strings must match what exists in the base.
 */

export const TABLES = {
  jurisdictions: "Jurisdictions",
  requirements: "Requirements",
  businesses: "Businesses",
  licenses: "Licenses",
  tasks: "Tasks",
  users: "Users",
} as const;

export const F = {
  users: {
    email: "Email",
    name: "Name",
    role: "Role",
    googleSub: "GoogleSub",
    lastLogin: "LastLogin",
  },
  jurisdictions: {
    name: "Name",
    level: "Level",
    state: "State",
    parent: "Parent",
  },
  requirements: {
    name: "Name",
    category: "Category",
    jurisdiction: "Jurisdiction",
    appliesToVertical: "AppliesToVertical",
    renewalFrequency: "RenewalFrequency",
    typicalFee: "TypicalFee",
    leadTimeDays: "LeadTimeDays",
    description: "Description",
    sourceUrl: "SourceURL",
    lastVerified: "LastVerified",
  },
  businesses: {
    name: "Name",
    vertical: "Vertical",
    state: "State",
    address: "Address",
    contactEmail: "ContactEmail",
    owner: "Owner",
  },
  licenses: {
    name: "Name",
    business: "Business",
    requirement: "Requirement",
    licenseNumber: "LicenseNumber",
    status: "Status",
    issueDate: "IssueDate",
    nextDueDate: "NextDueDate",
    assignedTo: "AssignedTo",
    notes: "Notes",
    documents: "Documents",
  },
  tasks: {
    title: "Title",
    license: "License",
    dueDate: "DueDate",
    done: "Done",
  },
} as const;

// Enumerations used across the app and seed data.
export const JURISDICTION_LEVELS = ["City", "County", "State", "Federal"] as const;
export const REQUIREMENT_CATEGORIES = [
  "License",
  "Permit",
  "Certification",
  "Filing",
] as const;
export const RENEWAL_FREQUENCIES = [
  "None",
  "Monthly",
  "Quarterly",
  "Annual",
  "Biennial",
] as const;
export const LICENSE_STATUSES = ["Active", "Pending", "Expired", "Lapsed"] as const;
export const USER_ROLES = ["standard", "admin"] as const;

// Verticals the generic dataset can describe. Used to drive Discovery filtering.
export const VERTICALS = [
  "Specialty Contractors",
  "Outpatient Clinics",
  "Restaurants / Food Service",
  "Financial / Insurance",
  "Logistics",
  "General",
] as const;

export type JurisdictionLevel = (typeof JURISDICTION_LEVELS)[number];
export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];
export type RenewalFrequency = (typeof RENEWAL_FREQUENCIES)[number];
export type LicenseStatus = (typeof LICENSE_STATUSES)[number];
export type Vertical = (typeof VERTICALS)[number];
export type Role = (typeof USER_ROLES)[number];
