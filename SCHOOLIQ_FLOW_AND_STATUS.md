# SchoolIQ — Complete End-to-End School Flow & Current System Audit

> **Purpose**: Is document mein poora **School Setup → Admissions → Academics → Teachers → Attendance** flow analyze kiya gaya hai — aur clearly bataya gaya hai ki **kya-kya real database se connected hai**, **kahan sirf Mock/Dummy UI chal raha hai**, aur **Admission ke baad student (`5 - Mars`) Attendance mein kyon nahi dikha**.

---

## 1. Ideal End-to-End School Flow (School Login se Daily Operations Tak)

```mermaid
flowchart TD
    A["1. Master Admin: School Onboard"] --> B["2. School Admin Login (/portal/CODE)"]
    B --> C["3. Academic Setup (Session, Branches, Classes, Sections, Subjects)"]
    C --> D["4. Staff & Teacher Creation + Class/Subject Assignment"]
    D --> E["5. Admissions & Student Enrollment (Class/Section Dropdown from DB)"]
    E --> F["6. Timetable & Teacher Allocation"]
    F --> G["7. Daily & Period Attendance + Gate Kiosk + Reports"]
```

---

## 2. Abhi Reality Kya Hai? (Module-by-Module Audit)

### ✅ Fully Working (Real Backend + PostgreSQL + Real Frontend UI)
| Module | Pages / Routes | Backend Module | Current Behaviour |
|---|---|---|---|
| **Auth & Multi-Tenant** | `/portal/[schoolCode]`, `/master-admin/login` | `auth` | Real JWT + HTTP-only cookie + Tenant isolation |
| **School Profile & Users** | `/settings/school-profile`, `/settings/user-management` | `schools`, `school-users` | Real DB! **Teachers/Staff abhi yahin se create hote hain** (`/api/school/users`) |
| **Admissions CRM** | `/admissions/*` (Enquiries, Applications, Pipeline) | `admissions` | Real DB! Confirm karne par student create hota hai |
| **Student Directory (SIS)** | `/academics/students`, `/academics/students/direct-admission` | `school-students` | Real DB! Aapka admission (`krishna kumar`, `1212`, `5 - Mars`) yahin se show ho raha hai |
| **Examinations & OMR** | `/examination/*` | `examinations` | Real DB! Subjects bhi abhi `examinations` (`SubjectsService`) ke through DB mein bante hain |
| **Attendance (New Engines)** | `/attendance/periods`, `/attendance/devices`, `/attendance/reports`, `/attendance/settings` | `attendance` | Real DB! Timetable, period attendance, finalization, devices, movement, QR cards |

---

### ⚠️ Backend Bana Hua Hai, Par Frontend UI Abhi MOCK Data Par Chal Raha Hai
In sabhi Attendance screens ke **real backend endpoints** (`attendance.controller.ts` / `attendance.service.ts`) already DB se connected hain, lekin frontend components abhi bhi `MOCK_*` / `localStorage` use kar rahe hain:

| Frontend Page | Component File | Backend Endpoint Ready? | Issue |
|---|---|---|---|
| **Daily Register (`/attendance`, `/attendance/students`)** | `app/attendance/page.tsx` | ✅ Yes (`/api/attendance/classes`, `/roster`, `/mark`) | **BUG**: `attendance.service.ts` line 151 mein `orderBy: [{ sortOrder: 'asc' }]` likha hai jabki `Class` table mein `numericGrade` column hai (`sortOrder` nahi hai) — isliye `/api/attendance/classes` fail ho raha hai aur `5 - Mars` dropdown mein nahi aata! |
| **Monthly Register (`/attendance/register`)** | `AttendanceRegisterView.tsx` | ✅ Yes (`/api/attendance/register`) | Frontend abhi `MOCK_STUDENT_MONTHLY_REGISTER` & `MOCK_CLASSES` dikha raha hai |
| **Staff Attendance (`/attendance/staff`)** | `StaffAttendanceView.tsx` | ✅ Yes (`/api/attendance/staff`, `/staff/mark`) | Frontend abhi `MOCK_STAFF_ATTENDANCE_LIST` dikha raha hai |
| **Student Leaves (`/attendance/student-leaves`)** | `StudentLeavesView.tsx` | ✅ Yes (`/api/attendance/leaves`) | Frontend abhi `MOCK_STUDENT_LEAVES` & `MOCK_CLASSES` dikha raha hai |
| **Corrections (`/attendance/corrections`)** | `AttendanceCorrectionsView.tsx` | ✅ Yes (`/api/attendance/corrections`) | Frontend abhi `MOCK_ATTENDANCE_CORRECTIONS` dikha raha hai |
| **Alerts (`/attendance/alerts`)** | `AttendanceAlertsView.tsx` | ✅ Yes (`/api/attendance/alerts`) | Frontend abhi `MOCK_ATTENDANCE_ALERTS` dikha raha hai |
| **Calendar (`/attendance/calendar`)** | `AttendanceCalendarView.tsx` | ✅ Yes (`/api/attendance/calendar`, `/holidays`) | Frontend abhi hardcoded `NOVEMBER_2026_DAYS` dikha raha hai |
| **Gate Kiosk (`/attendance/kiosk`)** | `AttendanceKioskView.tsx` | ✅ Yes (`/api/attendance/kiosk/*`) | Frontend abhi `localStorage` (`hardwareAttendanceStore.ts`) use kar raha hai |
| **Attendance Dashboard (`/attendance` command center)** | `AttendanceDashboardView.tsx` | ✅ Yes (`/api/attendance/dashboard`) | Component `MOCK_ATTENDANCE_KPIS` use kar raha hai (currently `/attendance` route directly `AttendancePage` render karta hai) |

---

### ❌ Missing Backend Module (UI Mock Only — Database Mein Save Nahi Hota)
Sabse bada gap **Academics & Staff Setup** mein hai. Backend (`schooliq-backend/src/`) mein **`academics` aur `staff` module hi nahi bana hai**:

| Screen | Component | Kya Hota Hai Abhi? |
|---|---|---|
| **Academic Configuration (`/academics/configuration`)** | `AcademicConfigurationView.tsx` | **100% Mock** (`MOCK_ACADEMIC_SESSIONS`, `MOCK_BELL_PERIODS`) — Session add/edit DB mein save nahi hota |
| **Classes & Sections (`/academics/classes`)** | `ClassesSectionsView.tsx` | **100% Mock** (`MOCK_CLASSES`, `MOCK_EMPLOYEES`) — Yahan se Class/Section add karna ya Class Teacher assign karna DB mein save nahi hota |
| **Subjects & Curriculum (`/academics/subjects`)** | `SubjectsCurriculumView.tsx` | **100% Mock** (`MOCK_SUBJECTS`) — DB mein Subjects abhi sirf Examination module ke API se bante hain |
| **Teachers & Staff (`/academics/teachers`, `/staff/*`)** | `StaffDirectoryView.tsx`, `StaffRegistrationWizardView.tsx` | **100% Mock** (`MOCK_EMPLOYEES`) — Real teachers sirf `/settings/user-management` se bante hain |
| **Main Timetable (`/academics/timetable`)** | `TimetableBuilderView.tsx` | **100% Mock** (Real timetable abhi sirf `/attendance/periods` ke andar bana hai) |
| **Lesson Planning / Homework** | `LessonPlanningView.tsx`, `HomeworkAssignmentsView.tsx` | **100% Mock** |

> **Important**: Aapka `5 - Mars` class/section DB mein isliye bana kyunki `school-students` / `admissions` ke enrollment helper (`resolveOrCreateClassAndSection`) mein agar class/section DB mein nahi milta, toh wo **admission ke waqt auto-create** kar deta hai! Lekin School Admin ke liye pehle se Classes, Sections, Subjects aur Teachers setup karne ka dedicated real backend CRUD nahi hai.

---

## 3. Recommended Execution Plan (Step-by-Step Kaam Shuru Karne Ke Liye)

Jab aap confirm karenge, hum is exact sequence mein kaam shuru karenge:

### Step 1: Turant Fix — Real Admission Student ko Attendance mein Show Karna (Quick Win)
1. `attendance.service.ts` line 151 mein `sortOrder` bug ko `numericGrade` se fix karna taaki `5 - Mars` aur `krishna kumar` turant `/attendance` mein load hon.
2. `attendance/students` vs `attendance` routes aur `AttendanceDashboardView` ko clean connect karna.

### Step 2: Real `Academics` Backend + UI Wiring (Master Setup Flow)
Naya `academics` NestJS module + Next.js `/api/academics/*` proxy banana aur in screens ko **real PostgreSQL** se connect karna:
1. **Academic Sessions & Branches API** → `/academics/configuration`
2. **Classes & Sections CRUD + Class Teacher Assignment API** → `/academics/classes` (taaki school pehle Classes/Sections/Capacity/Class Teacher setup kar sake)
3. **Subjects CRUD API** (existing `Subject` table reuse karke) → `/academics/subjects`
4. **Admissions & Student Registration Dropdowns** → `/academics/classes` aur `/academics/configuration` se bane real Classes, Sections, aur Sessions ko Admissions & Direct Registration forms mein strict/suggested dropdown ke roop mein dikhana!

### Step 3: Real `Teachers & Staff` Flow Unify Karna
1. `/academics/teachers` aur `/staff/directory` ko real `TenantMembership` + `User` (`/api/school/users` ya dedicated `/api/staff`) se connect karna, taaki wahan se add kiya hua Teacher directly:
   - Class Teacher assignment (`/academics/classes`) mein dikhe,
   - Subject/Period Timetable (`/attendance/periods` & `/academics/timetable`) mein dikhe,
   - Aur Staff Attendance (`/attendance/staff`) mein dikhe!

### Step 4: Baaki Attendance Tabs ko Mock se Real API par Shift Karna
`Register`, `Staff Attendance`, `Student Leaves`, `Corrections`, `Alerts`, `Calendar`, aur `Gate Kiosk` UI views ko `MOCK_*` / `localStorage` hata kar unke already-built `/api/attendance/*` backend APIs se connect karna.
