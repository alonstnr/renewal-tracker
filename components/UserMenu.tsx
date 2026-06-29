"use client";

import { signOut } from "next-auth/react";

export default function UserMenu({ email, role }: { email: string; role: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <div className="text-xs font-medium text-gray-700">{email}</div>
        {role === "admin" && (
          <div className="text-[10px] font-semibold uppercase tracking-wide text-brand">Admin</div>
        )}
      </div>
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/signin" })}
        className="btn btn-secondary px-2.5 py-1.5 text-xs"
      >
        Sign out
      </button>
    </div>
  );
}
