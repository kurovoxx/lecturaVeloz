import { Outlet } from 'react-router-dom'
import { AppShell } from './AppShell'
import { BottomNav } from './BottomNav'
import { teacherNavItems } from './nav-items'

export function TeacherLayout() {
  return (
    <AppShell nav={<BottomNav items={teacherNavItems} />}>
      <Outlet />
    </AppShell>
  )
}
