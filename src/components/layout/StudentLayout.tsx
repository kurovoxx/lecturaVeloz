import { Outlet } from 'react-router-dom'
import { AppShell } from './AppShell'
import { BottomNav } from './BottomNav'
import { studentNavItems } from './nav-items'

export function StudentLayout() {
  return (
    <AppShell nav={<BottomNav items={studentNavItems} />}>
      <Outlet />
    </AppShell>
  )
}
