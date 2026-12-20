import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

const LandingPage = lazy(() => import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })))
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/legal/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
)
const TermsOfServicePage = lazy(() =>
  import('@/pages/legal/TermsOfServicePage').then((m) => ({ default: m.TermsOfServicePage })),
)
const RefundPolicyPage = lazy(() =>
  import('@/pages/legal/RefundPolicyPage').then((m) => ({ default: m.RefundPolicyPage })),
)
const DataRetentionPage = lazy(() =>
  import('@/pages/legal/DataRetentionPage').then((m) => ({ default: m.DataRetentionPage })),
)
const CookiePolicyPage = lazy(() =>
  import('@/pages/legal/CookiePolicyPage').then((m) => ({ default: m.CookiePolicyPage })),
)
const AddChatbotGuidePage = lazy(() =>
  import('@/pages/seo/AddChatbotGuidePage').then((m) => ({ default: m.AddChatbotGuidePage })),
)
const EcommerceChatbotPage = lazy(() =>
  import('@/pages/seo/EcommerceChatbotPage').then((m) => ({ default: m.EcommerceChatbotPage })),
)
const AgencyChatbotPage = lazy(() =>
  import('@/pages/seo/AgencyChatbotPage').then((m) => ({ default: m.AgencyChatbotPage })),
)
const LaunchPage = lazy(() =>
  import('@/pages/LaunchPage').then((m) => ({ default: m.LaunchPage })),
)

const AuthShell = lazy(() => import('@/components/AuthShell').then((m) => ({ default: m.AuthShell })))
const ProtectedRoute = lazy(() =>
  import('@/components/ProtectedRoute').then((m) => ({ default: m.ProtectedRoute })),
)
const DashboardLayout = lazy(() =>
  import('@/components/layout/DashboardLayout').then((m) => ({ default: m.DashboardLayout })),
)

const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })))
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('@/pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const AcceptInvitePage = lazy(() =>
  import('@/pages/AcceptInvitePage').then((m) => ({ default: m.AcceptInvitePage })),
)

const OverviewPage = lazy(() =>
  import('@/pages/dashboard/OverviewPage').then((m) => ({ default: m.OverviewPage })),
)
const ChatbotsPage = lazy(() =>
  import('@/pages/dashboard/ChatbotsPage').then((m) => ({ default: m.ChatbotsPage })),
)
const ChatbotStudioPage = lazy(() =>
  import('@/pages/dashboard/ChatbotStudioPage').then((m) => ({ default: m.ChatbotStudioPage })),
)
const KnowledgeBasePage = lazy(() =>
  import('@/pages/dashboard/KnowledgeBasePage').then((m) => ({ default: m.KnowledgeBasePage })),
)
const ConversationsPage = lazy(() =>
  import('@/pages/dashboard/ConversationsPage').then((m) => ({ default: m.ConversationsPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/dashboard/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const IntegrationsPage = lazy(() =>
  import('@/pages/dashboard/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })),
)
const BillingPage = lazy(() =>
  import('@/pages/dashboard/BillingPage').then((m) => ({ default: m.BillingPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/dashboard/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080D18]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#7C5CFC] border-t-transparent" />
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Marketing & Legal Routes (no Supabase bundle loaded) */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/data-retention" element={<DataRetentionPage />} />
          <Route path="/cookie-policy" element={<CookiePolicyPage />} />
          <Route path="/guides/add-ai-chatbot-to-website" element={<AddChatbotGuidePage />} />
          <Route path="/use-cases/ecommerce-chatbot" element={<EcommerceChatbotPage />} />
          <Route path="/use-cases/agency-multi-tenant" element={<AgencyChatbotPage />} />

          {/* Auth & Protected Workspace Routes */}
          <Route element={<AuthShell />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/accept-invite" element={<AcceptInvitePage />} />
            <Route path="/launch" element={<LaunchPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="chatbots" element={<ChatbotsPage />} />
                <Route path="chatbots/:chatbotId" element={<ChatbotStudioPage />} />
                <Route path="knowledge" element={<KnowledgeBasePage />} />
                <Route path="conversations" element={<ConversationsPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="integrations" element={<IntegrationsPage />} />
                <Route path="billing" element={<BillingPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
