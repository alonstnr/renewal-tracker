import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/schema";

declare module "next-auth" {
  interface Session {
    user: {
      /** Airtable Users record id. */
      uid: string;
      role: Role;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
  }
}
