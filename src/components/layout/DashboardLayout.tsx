import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bot,
  CreditCard,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plug,
  Settings,
  X,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'
import { WorkspaceSwitcher } from '@/components/WorkspaceSwitcher'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { usePageMeta } from '@/lib/seo'
import { cn } from '@/lib/utils'

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/chatbots', label: 'My Chatbots', icon: Bot },
  { to: '/dashboard/knowledge', label: 'Knowledge Base', icon: Database },
  { to: '/dashboard/conversations', label: 'Conversations', icon: MessageSquare },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/integrations', label: 'Integrations', icon: Plug },
  { to: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
]

export function DashboardLayout() {
  usePageMeta({
    title: 'Dashboard — DEVANS IQ',
    description: 'DEVANS IQ multi-tenant AI chatbot workspace control plane.',
    noindex: true,
  })
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#111827] border-r border-white/[0.08] p-4">
      <div>
        <div className="flex items-center justify-between px-2 py-1.5">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC] lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <WorkspaceSwitcher />

        <nav className="mt-6 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#7C5CFC]/15 text-[#F8FAFC] border border-[#7C5CFC]/30'
                    : 'text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/[0.08] pt-4">
        <div className="mb-3 px-2">
          <div className="truncate text-xs font-medium text-[#F8FAFC]">
            {user?.user_metadata?.full_name || user?.email}
          </div>
          <div className="truncate text-[11px] text-[#94A3B8]">{user?.email}</div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-[#94A3B8] hover:text-red-400"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#080D18] text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-white/[0.08] bg-[#080D18]/80 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs text-[#94A3B8]">DEVANS IQ Control Plane</span>
          </div>
          <NavLink to="/dashboard/chatbots">
            <Button size="sm">New Chatbot</Button>
          </NavLink>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
