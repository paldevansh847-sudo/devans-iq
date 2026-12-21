import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  Bot,
  CreditCard,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plug,
  Search,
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
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [quickJumpOpen, setQuickJumpOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')

  const currentPageLabel = useMemo(() => {
    const path = location.pathname
    if (path === '/dashboard' || path === '/dashboard/') return 'Overview'
    if (path.startsWith('/dashboard/chatbots/')) return 'Chatbot Studio'
    const matched = navItems.find((item) => !item.end && path.startsWith(item.to))
    return matched?.label ?? 'Overview'
  }, [location.pathname])

  const filteredNavItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase()
    if (!q) return navItems
    return navItems.filter((item) => item.label.toLowerCase().includes(q))
  }, [quickQuery])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuickJumpOpen((prev) => !prev)
        setQuickQuery('')
      } else if (e.key === 'Escape') {
        setQuickJumpOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#11131C] border-r border-white/[0.08] p-4">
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
                    ? 'bg-[#6366F1]/15 text-[#F8FAFC] border border-[#6366F1]/35'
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
    <div className="flex min-h-screen bg-[#090A0F] text-[#F8FAFC]">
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
        <header className="flex h-14 items-center justify-between border-b border-white/5 bg-[#090A0F]/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs truncate">
              <span className="text-[#94A3B8]">Workspace</span>
              <span className="text-white/25">/</span>
              <span className="font-medium text-[#F8FAFC] truncate">{currentPageLabel}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQuickQuery('')
                setQuickJumpOpen(true)
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#11131C] px-2.5 py-1.5 text-xs text-[#94A3B8] transition-colors hover:border-indigo-500/40 hover:text-[#F8FAFC] cursor-pointer"
              aria-label="Quick navigation"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick jump</span>
              <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-[#CBD5E1]">
                ⌘K
              </kbd>
            </button>
            <Link
              to="/guides/add-ai-chatbot-to-website"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#11131C] px-2.5 py-1.5 text-xs text-[#94A3B8] transition-colors hover:border-white/20 hover:text-[#F8FAFC]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Docs</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Quick Jump Command Modal (⌘K / Ctrl+K) */}
      {quickJumpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-24 backdrop-blur-xs"
          onClick={() => setQuickJumpOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick workspace navigation"
            className="w-full max-w-md overflow-hidden rounded-xl border border-white/10 bg-[#11131C] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-3.5 py-2.5">
              <Search className="h-4 w-4 text-[#94A3B8]" />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to Overview, My Chatbots, Knowledge Base..."
                className="flex-1 bg-transparent text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/60 outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickJumpOpen(false)}
                className="rounded px-1.5 py-0.5 text-[11px] text-[#94A3B8] hover:bg-white/5"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {filteredNavItems.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-[#94A3B8]">
                  No matching dashboard sections
                </div>
              ) : (
                filteredNavItems.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setQuickJumpOpen(false)
                      navigate(item.to)
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#CBD5E1] transition-colors hover:bg-[#6366F1]/15 hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <item.icon className="h-4 w-4 text-[#6366F1]" />
                    <span>{item.label}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
