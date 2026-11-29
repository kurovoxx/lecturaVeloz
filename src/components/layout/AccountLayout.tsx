import { Outlet } from 'react-router-dom'
import { useAuth } from '@/features/auth/useAuth'
import { AppShell } from './AppShell'
import { BottomNav } from './BottomNav'
import { studentNavItems, teacherNavItems } from './nav-items'

export function AccountLayout() {
  const { profile } = useAuth()
  const items = profile?.role === 'teacher' ? teacherNavItems : studentNavItems

  return (
    <AppShell nav={<BottomNav items={items} />}>
      <Outlet />
    </AppShell>
  )
}
