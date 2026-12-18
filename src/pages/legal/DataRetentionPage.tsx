import { PublicLegalLayout } from '@/components/PublicLegalLayout'
import { usePageMeta } from '@/lib/seo'

export function DataRetentionPage() {
  usePageMeta({
    title: 'Data Retention Policy (Draft) — DEVANS IQ',
    description:
      'Draft Data Retention Policy explaining retention schedules for workspaces, knowledge vectors, conversations, quota reservations, rate limits, and audit logs.',
    canonicalPath: '/data-retention',
  })

  return (
    <PublicLegalLayout
      title="Data Retention Policy (Draft)"
      subtitle="Retention and deletion behaviour across databases, storage buckets, logs, and transient tables."
      lastUpdated="December 2026"
    >
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">1. Retention Schedule by Data Category</h2>
        <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111827]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-[#182235] text-[#F8FAFC]">
              <tr>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Implemented Retention / Behaviour</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[#CBD5E1]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">Workspaces, Chatbots & Settings</td>
                <td className="px-4 py-3">
                  Retained while the workspace is active; cascade-deleted when a workspace or chatbot
                  is deleted by an authorized owner.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">Knowledge Sources, Chunks & Embeddings</td>
                <td className="px-4 py-3">
                  Retained for retrieval until removed by an authorized workspace member or when the
                  parent chatbot/workspace is deleted. Uploaded source files must also be removed from
                  storage on source removal.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">Conversations & Messages</td>
                <td className="px-4 py-3">
                  Retained within the owning workspace for dashboard history and analytics until
                  workspace/chatbot deletion or scheduled archival policy:{' '}
                  <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: final retention days]</span>.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">In-Flight Quota Reservations</td>
                <td className="px-4 py-3">
                  Automatic 90-second TTL; released immediately upon chat completion/failure or
                  cleaned automatically on subsequent reservation checks.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">Workspace Invitations</td>
                <td className="px-4 py-3">
                  Expire automatically after their configured validity window and cannot be accepted
                  after expiration or revocation.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F8FAFC]">Immutable Audit Logs & Email Logs</td>
                <td className="px-4 py-3">
                  Append-only inside active workspaces (workspace owners/members cannot edit or
                  delete audit records); cascade-deleted only if the parent workspace is deleted, or
                  per statutory retention rules:{' '}
                  <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED]</span>.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F8FAFC]">2. Backups & Post-Deletion Residual Copies</h2>
        <p>
          Managed Supabase database backups follow the configured Supabase project backup schedule.
          Deleted records expire from automated database backups according to the hosting plan&apos;s
          backup rotation window:{' '}
          <span className="text-amber-300">[OWNER CONFIRMATION REQUIRED: confirm Supabase backup tier]</span>.
        </p>
      </section>
    </PublicLegalLayout>
  )
}
