import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import UserMenu from "@/components/UserMenu";
import "./globals.css";

export const metadata: Metadata = {
  title: "Renewal Tracker",
  description:
    "Regulatory Renewal & License Tracker — track every license, permit, certification and filing deadline across jurisdictions.",
};

const BASE_NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/businesses", label: "Businesses" },
  { href: "/licenses", label: "Licenses" },
];
const ADMIN_NAV = [{ href: "/requirements", label: "Regulatory Dataset" }];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const user = session?.user;
  const nav = user?.role === "admin" ? [...BASE_NAV, ...ADMIN_NAV] : BASE_NAV;

  return (
    <html lang="en">
      <body>
        <div className="min-h-screen">
          {user && (
            <header className="border-b border-gray-200 bg-white">
              <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
                <Link href="/" className="flex items-center gap-2 font-semibold text-brand">
                  <span className="text-xl">🛡️</span>
                  <span>Renewal Tracker</span>
                </Link>
                <nav className="flex gap-1 text-sm">
                  {nav.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <div className="ml-auto">
                  <UserMenu email={user.email ?? ""} role={user.role ?? "standard"} />
                </div>
              </div>
            </header>
          )}
          <main className={user ? "mx-auto max-w-6xl px-4 py-8" : ""}>{children}</main>
        </div>
      </body>
    </html>
  );
}
