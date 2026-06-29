import Link from "next/link";

export default function AccessDenied({
  message = "You don’t have access to this page.",
}: {
  message?: string;
}) {
  return (
    <div className="card border-amber-200 bg-amber-50 p-8 text-center">
      <div className="mb-2 text-2xl">🔒</div>
      <h2 className="font-semibold text-amber-900">Access restricted</h2>
      <p className="mt-1 text-sm text-amber-800">{message}</p>
      <Link href="/" className="mt-4 inline-block text-sm text-brand hover:underline">
        ← Back to dashboard
      </Link>
    </div>
  );
}
