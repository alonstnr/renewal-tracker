/** Rendered when Airtable env vars are missing, so the app degrades gracefully. */
export default function SetupNotice() {
  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold text-gray-900">Connect Airtable to get started</h2>
      <p className="mt-2 text-sm text-gray-600">
        This app stores everything in Airtable. Configure your credentials, then provision the base:
      </p>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-gray-700">
        <li>
          Copy <code className="rounded bg-gray-100 px-1">.env.example</code> to{" "}
          <code className="rounded bg-gray-100 px-1">.env.local</code> and add your{" "}
          <code className="rounded bg-gray-100 px-1">AIRTABLE_API_KEY</code>.
        </li>
        <li>
          Set <code className="rounded bg-gray-100 px-1">AIRTABLE_WORKSPACE_ID</code> (to create a new
          base) and run <code className="rounded bg-gray-100 px-1">npm run setup:airtable</code>.
        </li>
        <li>
          Put the printed <code className="rounded bg-gray-100 px-1">AIRTABLE_BASE_ID</code> into{" "}
          <code className="rounded bg-gray-100 px-1">.env.local</code> and restart{" "}
          <code className="rounded bg-gray-100 px-1">npm run dev</code>.
        </li>
      </ol>
    </div>
  );
}
