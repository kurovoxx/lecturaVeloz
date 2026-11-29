import { Navigate, Route, Routes } from 'react-router-dom'
import { AccountLayout } from '@/components/layout/AccountLayout'
import { StudentLayout } from '@/components/layout/StudentLayout'
import { TeacherLayout } from '@/components/layout/TeacherLayout'
import {
  RedirectIfAuthed,
  RequireAuth,
  RequireRole,
  RequireStudentCourse,
} from '@/features/auth/guards'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { CheckEmailPage } from '@/pages/CheckEmailPage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { StudentHomePage } from '@/pages/StudentHomePage'
import { ProfilePage } from '@/pages/ProfilePage'
import { TeacherDashboardPage } from '@/pages/TeacherDashboardPage'
import { TextDetailPage } from '@/pages/TextDetailPage'
import { TextLibraryPage } from '@/pages/TextLibraryPage'
import { ReadingRecorderPage } from '@/pages/ReadingRecorderPage'
import { ReadingResultPage } from '@/pages/ReadingResultPage'
import { ReadingHistoryPage } from '@/pages/ReadingHistoryPage'
import { AchievementsPage } from '@/pages/AchievementsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <RedirectIfAuthed>
            <LoginPage />
          </RedirectIfAuthed>
        }
      />
      <Route
        path="/registro"
        element={
          <RedirectIfAuthed>
            <RegisterPage />
          </RedirectIfAuthed>
        }
      />
      <Route path="/verifica-correo" element={<CheckEmailPage />} />

      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <OnboardingPage />
          </RequireAuth>
        }
      />

      <Route
        element={
          <RequireAuth>
            <RequireRole role="student">
              <RequireStudentCourse>
                <StudentLayout />
              </RequireStudentCourse>
            </RequireRole>
          </RequireAuth>
        }
      >
        <Route path="/app" element={<StudentHomePage />} />
        <Route path="/app/leer" element={<TextLibraryPage />} />
        <Route path="/app/leer/:textId" element={<TextDetailPage />} />
        <Route path="/app/leer/:textId/grabar" element={<ReadingRecorderPage />} />
        <Route
          path="/app/leer/:textId/resultado/:readingId"
          element={<ReadingResultPage />}
        />
        <Route path="/app/analisis" element={<ReadingHistoryPage />} />
        <Route path="/app/logros" element={<AchievementsPage />} />
      </Route>

      <Route
        path="/docente"
        element={
          <RequireAuth>
            <RequireRole role="teacher">
              <TeacherLayout />
            </RequireRole>
          </RequireAuth>
        }
      >
        <Route index element={<TeacherDashboardPage />} />
      </Route>

      <Route
        path="/perfil"
        element={
          <RequireAuth>
            <AccountLayout />
          </RequireAuth>
        }
      >
        <Route index element={<ProfilePage />} />
      </Route>

      <Route path="/inicio" element={<Navigate to="/app" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
