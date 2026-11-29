import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const DEMO_SCHOOL_ID = '00000000-0000-0000-0000-000000000001'
const DEMO_PASSWORD = 'Demo1234!'

const USERS = [
  {
    email: 'docente@demo.cl',
    fullName: 'Profesora Demo',
    role: 'teacher',
    course: null,
    teacherCourse: { grade: 4, section: 'A' },
  },
  {
    email: 'estudiante@demo.cl',
    fullName: 'Estudiante Demo',
    role: 'student',
    course: { grade: 4, section: 'A' },
  },
]

function loadEnvFile(path) {
  if (!existsSync(path)) return
  const content = readFileSync(path, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separator = line.indexOf('=')
    if (separator === -1) continue
    const key = line.slice(0, separator).trim()
    let value = line.slice(separator + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
}

loadEnvFile(resolve(process.cwd(), '.env.local'))
loadEnvFile(resolve(process.cwd(), '.env'))

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !secretKey) {
  console.error(
    'Faltan SUPABASE_URL (o VITE_SUPABASE_URL) y SUPABASE_SECRET_KEY en .env.local',
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function findUserByEmail(email) {
  let page = 1
  for (;;) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    })
    if (error) throw error
    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email.toLowerCase(),
    )
    if (found) return found
    if (data.users.length < 200) return null
    page += 1
  }
}

async function ensureUser(user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: user.email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: user.fullName, role: user.role },
  })

  if (!error && data.user) return data.user

  const existing = await findUserByEmail(user.email)
  if (existing) {
    const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: user.fullName, role: user.role },
    })
    if (updateError) throw updateError
    return existing
  }

  throw error
}

async function resolveCourse(course) {
  if (!course) return null
  const { data, error } = await supabase
    .from('courses')
    .select('id')
    .eq('school_id', DEMO_SCHOOL_ID)
    .eq('grade', course.grade)
    .eq('section', course.section)
    .single()
  if (error) throw error
  return data.id
}

async function main() {
  for (const user of USERS) {
    const authUser = await ensureUser(user)
    const courseId = await resolveCourse(user.course)
    const teacherCourseId = await resolveCourse(user.teacherCourse)
    const { error } = await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        role: user.role,
        full_name: user.fullName,
        school_id: DEMO_SCHOOL_ID,
        course_id: courseId,
      },
      { onConflict: 'id' },
    )
    if (error) throw error

    if (teacherCourseId) {
      const { error: assignError } = await supabase
        .from('courses')
        .update({ teacher_id: authUser.id })
        .eq('id', teacherCourseId)
      if (assignError) throw assignError
    }

    console.log(`✓ ${user.role}: ${user.email}`)
  }

  console.log(`\nContraseña para ambos usuarios: ${DEMO_PASSWORD}`)
}

main().catch((error) => {
  console.error('No se pudieron crear los usuarios demo:', error)
  process.exit(1)
})
