# opencodeContext.md — Living Project Context

> **Maintenance Protocol:** This file is the single source of truth for AI/session context.
> It MUST be updated whenever any of the following happens on branch `Umar`:
> 1. Any code change is made (new/edited/deleted files, dependency changes, config changes).
> 2. Code is pulled (`git pull`) into `Umar`.
> 3. A branch (e.g., `Samer`, `main`) is merged into `Umar`.
> After each such event: re-inspect what changed (`git diff`/`git log`), and update the
> affected sections below (Architecture, Screens, Store, Services, Changelog). Keep the
> Changelog section chronological.

---

## 1. Project Overview

- **Name:** Workspace Management System (WMS) — "Acme Tech Solutions", enterprise ID `WMS-PK-982`
- **What it is:** A React Native (JavaScript, no TypeScript) mobile app for managing employees,
  attendance (GPS geofence), leave requests, tasks, HR tickets, salary estimates,
  and client requirements across **5 role-based portals**.
- **Nature:** A semester Mobile-App-Dev course project deliberately built to showcase the full
  React Native syllabus (class components, all list types, all hooks, Context + Redux, AsyncStorage,
  drawer/tabs/stack navigation). Code contains "Syllabus Requirement:" comments.
- **Backend:** Node.js + Express 5 + MySQL (`workspaceManagement_backend/`). Auth/session is
  in-memory in `AuthContext`; companies, users, tasks, task logs/assignments, attendance, leaves,
  HR tickets, salary config and client requirements are MySQL-backed. Manager-specific endpoints
  live in `workspaceManagement_backend/src/manager/` and are mounted at `/api/manager`. A few
  legacy HR screens still use AsyncStorage. AsyncStorage is **not** the source of truth for users,
  tasks, requirements, leaves or attendance; task screens use `services/taskApi.js` with an
  explicit `companyId`.
- **Single database:** MySQL `workspace_management` is the shared source for auth/admin, tasks,
  requirements, leaves, tickets, attendance and salary. Manager screens load the company roster via
  `fetchCompanyUsersApi(companyId)` and use the manager API for team data; no manager business data
  is synced through AsyncStorage (only device preferences).
- **Blueprint:** `repo/workforce_management_system_developer_blueprint.md` (repo root) is the
  authoritative spec: role permission matrix, syllabus compliance matrix, formulas, and 6 phased
  build prompts. Consult it before large changes.

## 2. Repository Layout

```
repo/                                  (git root; branches: main, Samer, Umar[current])
├── README.md
├── documentation/
│   ├── bug report.txt
│   ├── steps required to setup this project.txt
│   └── agents/concurrent-task-report.md   ← multi-agent task/status board
├── workforce_management_system_developer_blueprint.md   ← full spec / source of truth
├── workspaceManagement_backend/       ← Node.js/Express + MySQL API
│   ├── server.js                     (entry: loads .env, starts app on :5000)
│   └── src/{app.js, config/, routes/, controllers/, services/, utils/, schema/}
└── workspaceManagement_frontend/      ← React Native app (working dir)
    ├── android/                       (no ios/ folder; Android only)
    ├── src/
    ├── App.js, index.js
    ├── babel.config.js, metro.config.js, jsconfig.json, app.json
    ├── .eslintrc.js, .prettierrc.js, jest.config.js
    └── package.json
```

## 3. Tech Stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | React Native **0.86.2**, React **19.2.3** | Plain JavaScript (jsconfig for editor; no TS) |
| Node | >= 22.11.0 | Hermes enabled, new-architecture era |
| Navigation | `@react-navigation/native` 7.x + native-stack, bottom-tabs, drawer | + screens, safe-area-context, gesture-handler, reanimated, worklets |
| State | `@reduxjs/toolkit` 2.x + `react-redux` 9.x | **All reducers synchronous**; `serializableCheck: false`; no thunks |
| Session/theme | React Context (session) + Redux (theme) | `AuthContext`; dark/light flag lives in `themeSlice` |
| Storage | `@react-native-async-storage/async-storage` 3.x | Keys namespaced `@wms_*` (offline domains; users/company/auth are MySQL-backed) |
| HTTP | `fetch` (new 2026-11-15) | `services/api.js` (auth / super-admin / admin) plus `apiClient.js` wrappers (`leaveApi.js` / `ticketApi.js` / `attendanceApi.js` / task / salary) |
| Icons | Custom unicode `Icon` component | `@expo/vector-icons` is installed but **never used** |
| Firebase | `@react-native-firebase/app` ^27.2.0 + `@react-native-firebase/firestore` ^27.2.0 | Added in package.json (2026-11-16); not yet wired into any screen |
| Testing | Jest (`@react-native/jest-preset`) | **No tests exist in src/** |
| Scripts | `npm run android`, `npm start`, `npm test` | No `ios` script |

**Backend stack (2026-11-15 / 2026-12-06):** Node.js + Express 5, `mysql2/promise` pool, `cors`,
`dotenv`, `multer` (selfie image uploads), `nodemon` (dev). MySQL 8.4.7 via WAMP, database
`workspace_management`
(schema `workspaceManagement_backend/src/schema/wms_schema.sql`, demo rows in `demo_seed.sql`).
API base for the Android emulator: `http://10.0.2.2:5000/api`.

## 4. Architecture

### Entry & Providers (`App.js` nesting order)
`Redux Provider` → `ThemeBootstrap` (restores saved theme once) → `AuthProvider` → `SafeAreaProvider` → `ThemedStatusBar` + `AppNavigator`.
`index.js` imports `react-native-gesture-handler` first (required for drawer).

### Navigation (`src/navigation/`)
- **`AppNavigator.js`** — root auth guard inside `NavigationContainer`:
  - No `currentUser` → **AuthStack**: `Login` only (self-signup `Register` screen was **removed**)
  - `role === 'SUPER_ADMIN'` → `SuperAdminNavigator` (hardcoded platform owner; see §8.1)
  - `role === 'ADMIN'` → `AdminDrawerNavigator` (Drawer wrapping stack; NO bottom tabs)
  - `'HR'` → `HRNavigator`, `'MANAGER'` → `ManagerNavigator`,
    `'CLIENT'` → `ClientNavigator`, else `'EMPLOYEE'` → `EmployeeNavigator`
  - Custom splash view while `isSplashLoading`
- All navigators use `headerShown: false` (custom `HeaderBar`); tab bars themed via
  `useTheme().getRolePalette(role)`.

| Role | Navigator | Tabs | Stack (beyond tabs) |
|---|---|---|---|
| SUPER_ADMIN | Tabs + stack | Dashboard, Company Admins | SuperAdminProfile. Hardcoded platform owner; manages Company Admin accounts (add/remove) |
| ADMIN | Drawer → stack | — | AdminDashboard, CompanyProfile, EmployeeDirectory, EmployeeForm, AdminProfile. Custom drawer: Executive Dashboard, Profile & Theme, Logout (no reset/badge) |
| HR | Tabs + stack | Dashboard, Attendance, Payroll, Tickets | SalaryConfig, HRTicketDetail, HRProfile |
| MANAGER | Tabs + stack | Dashboard, Team & Leave, Tasks, Requirements | TeamLeaveRequests, TaskDetail, RequirementCoordination, ManagerProfile |
| EMPLOYEE | Tabs + stack | Workspace, Attendance, Salary, Work & Requests | MyLeaveRequests, MyHRTickets, MyTasks, EmployeeProfile |
| CLIENT | Tabs + stack | Dashboard, Milestones | ClientProfile (receives `onLogout` prop) |

### Role Permission Rules (from blueprint §2, enforced via `src/utils/permissions.js`)
- **SUPER_ADMIN** (hardcoded, not in seed data) provisions Company Admin accounts (email+password) from the Super Admin portal. Only it has `canManageCompanyAdmins`.
- **Only ADMIN** creates/edits user accounts and edits own profile text fields.
- HR/MANAGER/EMPLOYEE/CLIENT profile fields are read-only (`🔒`), but **all roles** can change own DP.
- **Only MANAGER/ADMIN** create requirements & tasks; CLIENT is review-only (milestones, broadcasts, clarification replies).
- **No self sign-up**: the public `register()` was removed from AuthContext and RegisterScreen deleted.

### Domain Core Formulas
- **Geofence** (`src/utils/geofence.js`): Haversine distance; punch blocked outside office radius (default **200 m**, Lahore campus 31.5204/74.3587).
- **Salary** (`src/utils/salaryCalculator.js`): `unexcused = W − (present + paidLeave + unpaidLeave)`;
  `net = base − (unexcused × rateAbsent + unpaidLeave × rateUnpaid) + allowances`; W=22, 5000/3500 PKR rates; currency PKR.
- **Dual-deadline conflict** (`src/services/taskApi.js`): tasks carry internal engineer due vs external client due;
  `bufferDays`, `hasConflict` computed at `createTask`.
- **Broadcast / reply timestamps** (`src/utils/timeAgo.js`): `timeAgo(createdAt)` → `Just now` / `12m ago` /
  `3h ago` / `18 Oct, 14:32`; returns `''` when an entry has no `createdAt` (older entries) so no false
  "Just now" is shown. Manager + client requirement screens both use it.

## 5. Source Map (`src/`)

```
src/
├── assets/images/          index.js asset map + 11 images (currently 1x1 px placeholder stubs)
├── components/common/      AppInput, DatePickerModal, HeaderBar, Icon +
                          AppButton, IconButton, ChipButton, CardButton, TextButton (reusable buttons, 2026-11-13)
├── context/                AuthContext.js (ThemeContext removed — theme is in Redux now)
├── data/seedData.js        seed "database": company, salary config, HR tickets only;
│                           attendance / leaves / tasks seeds are now empty arrays
│                           — SEED_USERS + SEED_DEPARTMENTS + SEED_ANNOUNCEMENTS
│                           + SEED_NOTIFICATIONS + SEED_REQUIREMENTS **removed**
├── hooks/                  useTheme.js (Redux-backed theme + role palette)
├── navigation/             AppNavigator + 5 role navigators + SuperAdminNavigator (see §4)
├── screens/                35 screens (see §6)
├── services/               storageService.js (AsyncStorage + seed/reset),
│                           taskApi.js (MySQL tasks) + requirementService.js (AsyncStorage requirements) +
│                           requirementApi.js (MySQL: fetchClientRequirements, submitClarificationReply) +
│                           salaryApi.js (MySQL: fetchSalaryConfigApi) +
│                           leaveApi.js / ticketApi.js / attendanceApi.js (MySQL employee APIs)
├── store/                  index.js + slices/ (1 slice: theme — see §7)
└── utils/                  geofence.js, imagePicker.js, permissions.js, salaryCalculator.js,
                          superAdminConfig.js, timeAgo.js, validation.js, attendanceStats.js
```

### Super Admin account (`src/utils/superAdminConfig.js`)
- **Hardcoded** (not in seed data / AsyncStorage): email `superadmin@wms.com`, password `SuperAdmin@123`,
  role `SUPER_ADMIN`, id `SUP-001`. Login with these creds opens the Super Admin portal.
- Company Admins created there go through `POST /api/super-admin/admins`, which transactionally
  inserts a `companies` row + an `ADMIN` row in MySQL `users`; the Admin portal then loads the
  company and its users from the backend.

### Key components
- **`HeaderBar`** — custom header wrapped in `SafeAreaView` (`edges={['top']}`); admin hamburger,
  back chevron, avatar→profile; optional `rightAction`; returns `null` when `isEmbedded`.
- **`AppInput`** — themed `forwardRef` TextInput; password eye toggle, "Locked (Admin Managed)" badge.
- **`DatePickerModal`** — custom calendar (no native picker); "today" is hardcoded to **2026-10-18**.
- **DP gallery picker** (`src/utils/imagePicker.js`) — `pickProfilePictureFromGallery(onPicked)`
  wraps `launchImageLibrary` (`mediaType: 'photo'`, `selectionLimit: 1`); returns the picked
  photo's local URI; `<Image>` scales it into the circular DP frame. Replaces the deleted
  `AvatarPickerModal`.
- **`Icon`** — ~60 glyph names mapped to unicode (offline icon system).

### Contexts
- **`AuthContext`**: `currentUser`, `isSplashLoading`, `login`, `updateCurrentUser`, `logout`.
  `login()` checks the hardcoded Super Admin first, otherwise calls `POST /api/auth/login`
  (MySQL `users` joined with `companies`/manager info). `updateCurrentUser` calls
  `PUT /api/auth/profile` and merges the returned user into the session; `logout` just clears the
  in-memory session. There is no AsyncStorage session restore — a reload returns to Login.
  `isSplashLoading` is a fixed 500 ms timer; passwords are **plaintext** in MySQL.
- **Theme (Redux `store/slices/themeSlice.js` + `src/hooks/useTheme.js`)**: light/dark persisted to
  `@wms_theme_preference`; `ROLE_THEMES` — ADMIN `#1E293B`, HR `#0F766E`, MANAGER `#1D4ED8`,
  EMPLOYEE `#4338CA`, CLIENT `#92400E`.

## 6. Screens Inventory (34)

**auth/** — `LoginScreen` (useRef focus chaining, validation, remember-device; bottom card explains accounts are issued, no signup). ~~RegisterScreen~~ **deleted** (self sign-up removed).

**superAdmin/** (new; themed `#0F172A` midnight slate, matches app's dark-navy family) —
`SuperAdminDashboardScreen` (welcome, platform stats from `/api/super-admin/stats`, onboarding
steps, module shortcut), `CompanyAdminsScreen` (add Company Admin: company name/admin name/
email/password → transactional `companies` + `ADMIN` row via the backend; FlatList of admins with
Alert-confirmed remove), `SuperAdminProfileScreen` (read-only hardcoded profile, dark-mode switch,
logout).

**admin/** — `AdminDashboardScreen` (workforce snapshot KPIs (Total/Active/Deactivated — no
  Departments card) loaded from the MySQL backend via `services/api.js` on mount + focus; org card
  rendered only when `company.name` is set, otherwise a "Set Up Your Company Profile" prompt;
  "Recent Administrative Activity" section removed), `CompanyProfileScreen` (single Main Campus
  geofence policy + payroll deduction rates, loaded/saved via `/api/admin/company/:companyId`),
  ~~`DepartmentManagementScreen`~~ **deleted** (department logic removed), `EmployeeDirectoryScreen`
  (SectionList **grouped by role**, search, role filters, active toggle persisted via
  `PATCH /api/admin/users/:email/status`; users loaded from the backend and company-scoped),
  `EmployeeFormScreen` (add/edit user — role picker only, **no department picker**; gallery DP
  picker; manager hierarchy from the company's backend users; creates/updates via
  `POST|PUT /api/admin/users`; Company Admins cannot create another `ADMIN`),
  `AdminProfileScreen` (only editable profile).
~~`AnnouncementsFeedScreen`~~ + ~~`NotificationsScreen`~~ **deleted** (features not implemented;
also removed from the admin drawer).

**hr/** — `HRDashboardScreen` (KPIs, ticket count), `CompanyAttendanceScreen` (SectionList by
attendance status, date filter), `SalaryEstimatesScreen` (FlatList w/ header+footer, per-employee
net pay via calculator, recalculate), `HRTicketListScreen`, `HRTicketDetailScreen` (chat timeline,
approve/reject; attendance-correction tickets also dispatch `overrideAttendance` → salary recalcs),
`SalaryConfigScreen` (**useReducer**; company-wide + per-employee overrides, allowances),
`HRProfileScreen` (read-only + DP upload).

**manager/** — all team lists are scoped to `u.managerId === currentUser.id` (real reports loaded
from MySQL via `fetchCompanyUsersApi(currentUser.companyId)`; user id/managerId are emails).
Business data comes from the manager backend (`/api/manager/...`): requirements, team leaves and
team attendance are all MySQL-backed. Shared logic lives in `manager/helpers/` (one barrel import):
`dates`, `deadlines`, `team`, `tasks`, `attendance`, `leaves`, `requirements`, `dashboard` and
`preferences`. `ManagerDashboardScreen` (parallel load of users/tasks/requirements/today punches;
real KPIs: attendance present/total, team task count + dual-deadline conflict count, requirement
count), `TeamAttendanceScreen` (SectionList of direct reports' logs for a shift-steppable date,
3-state pills, real present/on-leave/absent counts, empty state), `TeamLeaveRequestsScreen`
(team-scoped leave list from MySQL; approve/reject **requires** a review comment and persists the
decision + reviewer + timestamp; tab counts from real data; empty state), `TaskManagementScreen`
(status tabs, create task w/ multi-assignee + dual deadlines + live conflict warning; engineer picker =
real team; guards for no team / no assignee), `TaskDetailScreen` (progress, notes, edit modal, milestone
sync toggle; real team, today-based date defaults), `RequirementCoordinationScreen` (MySQL requirement
list guarded by an empty state, **Client Organization dropdown** from the company's `CLIENT` accounts,
with loading/no-clients notes and a required selection; creates requirements in MySQL so the client
portal sees the same row, milestones (add row + **minus button per milestone with a confirm dialog**,
progress recalculated by the backend), lifecycle state, client broadcasts authored by the current user
**plus a "Published Broadcasts" history right under the publish button** — shows each broadcast's author
and a `timeAgo(b.createdAt)` label, with an empty note before the first publish; **plus a "Client
Replies" list for the selected requirement** with author + `timeAgo(cr.createdAt)` and an empty note,
and each target chip's sub-label shows the requirement's client-reply count), `ManagerProfileScreen`
(read-only + DP upload; no stats/pulse card; "sound on tasks" is the only AsyncStorage-persisted
manager setting).

**employee/** — `EmployeeDashboardScreen` (attendance + salary cards fed by the backend
`fetchMyAttendance`, month absence/pay math unchanged), `AttendanceActionScreen` (**useReducer** GPS
telemetry over the DB company geofence + **WebView/Leaflet map** showing office geofence circle,
user location dot, radius legend, and center-office/center-user controls; shift window + today's
punches from the backend; blocks outside-radius and late check-in / early check-out), `force GPS
refresh` button, recent punch logs with distance/geofence-verified status), `MySalaryEstimateScreen`
(transparent payslip, month cycles), `WorkAndRequestsHubScreen`
  (segment switcher embedding the 3 screens below via `isEmbedded`), `MyLeaveRequestsScreen` (single
  leave type, date range, overlap validation; loads/submits via the backend API), `MyHRTicketsScreen`
  (subject/body/event-date form + ticket history; submits and lists via the backend API),
  `MyHRTicketDetailScreen` (ticket info + HR discussion thread; replies via the backend API),
`MyTasksScreen` (MySQL tasks via `loadTasks({ companyId })`, status tabs, quick % progress),
`EmployeeProfileScreen`; the dashboard task card uses `loadMyTasks({ userEmail, companyId })`.

**client/** — both requirement screens are **scoped to the logged-in client**: they filter on
`r.clientId === currentUser.id` (set by the manager's Client Organization dropdown at creation time),
so a client only ever sees requirements created against its own account, and render an empty-state
card when there are none; headers use `currentUser.name`. `ClientDashboardScreen` (deliverable KPIs, no
submit button), `MyRequirementsScreen` (milestone checklist read-only + clarification replies,
author = `currentUser.name`; `selectedReqId` state lets the client tap any "Other Requirements"
card to feature it — falls back to the first requirement; management broadcasts and the client's own
replies both show a `timeAgo(...)` label via `src/utils/timeAgo.js`), `ProfileSettingsScreen` (**class component**
reading `currentUser` from AuthContext via `static contextType`; DP updates go through
`updateCurrentUser` → session + AsyncStorage; all displayed details come from the provisioned
account + the admin-set Company Profile name loaded from `@wms_company` in `componentDidMount`).

## 7. Redux Store

`configureStore({ theme })` — **only one slice remains.**
**State is in-memory only — the theme flag resets on reload and is restored from `@wms_theme_preference` at
boot** (`App.js` → `ThemeBootstrap`). All reducers synchronous.
**No `users` / `company` / `tasks` / `requirements` / `tickets` / `leaves` / `attendance` / `salary` slices** -
those datasets are either loaded from MySQL through `services/api.js` / `apiClient.js` (users,
companies, tasks, requirements, leaves, tickets, attendance, salary) or still read from the legacy
HR AsyncStorage services. Screens hold them in local `useState`, load on mount + focus.

| Slice | State | Notable actions |
|---|---|---|
| theme | `{ isDark }` | setDarkMode (restores saved theme at boot + persists every toggle to `@wms_theme_preference`) |

~~`company`~~ slice **deleted** (moved to AsyncStorage `@wms_company` — see §8);
~~`announcements`~~ + ~~`notifications`~~ slices **deleted** (features removed);
~~`users`~~ slice deleted earlier; ~~`tasks`~~ + ~~`requirements`~~ + ~~`tickets`~~ + ~~`leaves`~~ +
~~`attendance`~~ + ~~`salary`~~ slices **deleted** (moved to AsyncStorage — see §8).
The theme flag was moved out of the old `ThemeContext` into the `theme` slice (see §5).

## 8. Services & Storage

- **`storageService.js`** — AsyncStorage JSON wrapper; `STORAGE_KEYS` (12 `@wms_*` keys);
  `initializeSeedDataIfNeeded()` (first-run seed via `@wms_app_initialized` + one-time demo-user
  purge via `@wms_demo_users_cleaned`); `resetToSeedData()` (multiSet of all domain data;
  now internal only — the Admin drawer reset button was removed).
- **`companyService.js`** — the company profile is no longer in Redux. `loadCompanyProfile()` (saved
  `@wms_company` overlaid on `SEED_COMPANY` so the shape is always complete) / `saveCompanyProfile(payload)`
  (read → merge → write → return). Used by `AdminDashboardScreen` (org card) and `CompanyProfileScreen`
  (form load + save); the client `ProfileSettingsScreen` still reads `@wms_company` directly.
- **`taskApi.js`** - tasks are MySQL-backed. `loadTasks({ companyId })` maps the company roster
  from `fetchCompanyUsersApi()` and reads `GET /api/tasks`; `loadMyTasks({ userEmail, companyId })`
  filters for the employee. Mutations `createTask`, `editTask`, `updateTaskStatus`,
  `toggleMilestoneSync`, `addTaskLog` all require `companyId` and return the fresh list. The old
  AsyncStorage `taskService.js` was removed by the Manager branch.
- **Manager requirement API (new)** — `services/requirementApi.js` keeps the client read/reply calls
  (`fetchClientRequirements`, `submitClarificationReply` on `/api/requirements`) and adds the manager
  calls (`fetchManagerRequirements`, `createRequirement`, `updateRequirementLifecycle`,
  `deleteRequirement`, `addRequirementMilestone`, `toggleRequirementMilestone`,
  `removeRequirementMilestone`, `publishRequirementBroadcast`) on `/api/manager/requirements`.
  Every manager write returns the fresh manager list. The old AsyncStorage `requirementService.js`
  was deleted; requirements are no longer stored in `@wms_requirements`.
- Consumer screens: ManagerDashboard, TaskManagement, TaskDetail (manager); MyTasks,
  EmployeeDashboard (employee) use `taskApi.js` and pass `companyId`; the manager
  `RequirementCoordinationScreen` uses `requirementApi.js`; the client dashboard / MyRequirements
  still read via `requirementApi.js`. Each holds the list in local `useState`, loads on mount
  **and on `navigation.addListener('focus')`** (tab screens stay mounted), and gates the first
  render with an `isDataLoaded` flag.
- **Manager backend folder (new)** — `workspaceManagement_backend/src/manager/` contains
  `managerRoutes.js`, `managerController.js`, `managerService.js`, `managerHelpers.js` and
  `manager_upgrade.sql` (plus a short README). Flow is route → controller → service → MySQL, mounted
  at `/api/manager`. The shared route/controller/service files for requirements, leaves and attendance
  are back to their simple client/employee versions; all manager code lives in that one folder.
- **Employee leave API (new 2026-11-15)** — `services/apiClient.js` (fetch wrapper +
  `API_BASE_URL`) and `services/leaveApi.js` (`fetchMyLeaves`, `submitLeaveRequest` plus manager
  `fetchTeamLeaves` / `approveTeamLeave` / `rejectTeamLeave` on `/api/manager/leaves`).
  `MyLeaveRequestsScreen`, the manager `TeamLeaveRequestsScreen`, and HR leave review use these;
  the old AsyncStorage `leaveService.js` has been removed.
- **Employee HR ticket API (new 2026-11-15)** — `services/ticketApi.js` (`fetchMyTickets`,
  `createHrTicket`, `sendTicketMessage`) on top of `apiClient.js`. `MyHRTicketsScreen` and
  `MyHRTicketDetailScreen` use these (mount + focus reload, loading/error states, submit/send
  spinners); `services/ticketService.js` (AsyncStorage `@wms_tickets`) now serves only the HR
  screens (`HRTicketListScreen`, `HRTicketDetailScreen`).
- **Employee attendance API (2026-11-15 / 2026-12-06)** — `services/attendanceApi.js` gains
  `fetchAttendanceStatus` (`GET /attendance/status`), `checkInToShift` and `checkOutOfShift`
  (`POST /attendance/check-in|check-out`) alongside the existing `fetchMyAttendance`. The company
  geofence (lat/lng/radius), shift window and today's punch state all come from MySQL and the
  Haversine check is mirrored server-side. **Selfie verification (2026-12-06):** `checkInToShiftWithSelfie`
  and `checkOutOfShiftWithSelfie` send multipart/form-data (`selfie` image file + `userEmail` +
  `latitude` + `longitude`) to `/attendance/check-in/selfie` and `/attendance/check-out/selfie`.
  `AttendanceActionScreen` and `EmployeeDashboardScreen` use these; `services/attendanceService.js`
  (AsyncStorage `@wms_attendance`) now serves only the HR screens (`CompanyAttendanceScreen`,
  `SalaryEstimatesScreen`) and `TeamAttendanceScreen`.
- **Manual location override (dev/testing)** — `AttendanceActionScreen` includes a
  "Set Manual Location" button that opens lat/lng input fields and dispatches `SET_LOCATION`
  directly to the GPS reducer, bypassing `getCurrentPosition()`/emulator GPS. Pre-filled with
  Lahore office coordinates (31.5204, 74.3587) inside the 200m geofence radius.
  spinners); the HR ticket queue and detail screens also use this API. The old AsyncStorage
  `ticketService.js` has been removed.
- **Employee attendance API (new 2026-11-15)** — `services/attendanceApi.js` gains
  `fetchAttendanceStatus` (`GET /attendance/status`), `checkInToShift` and `checkOutOfShift`
  (`POST /attendance/check-in|check-out`) alongside the existing `fetchMyAttendance`. The company
  geofence (lat/lng/radius), shift window and today's punch state all come from MySQL and the
  Haversine check is mirrored server-side. `AttendanceActionScreen` and `EmployeeDashboardScreen`
  use these; manager team attendance comes from `GET /api/manager/attendance`.
  HR company attendance and payroll estimates use the company attendance API; the old
  AsyncStorage `attendanceService.js` has been removed.
- ~~`networkService.js`~~ **deleted** (only existed for the announcements feature's `fetch` demo).
- **Client requirement API (2026-11-16)** — `services/requirementApi.js` on top of `apiClient.js`:
  `fetchClientRequirements(clientEmail)` (`GET /api/requirements?clientEmail=...`) and
  `submitClarificationReply({ reqId, authorEmail, message })` (`POST /api/requirements/:id/replies`).
  Used by client screens for requirement browsing and clarification replies.
- **Salary config API (2026-11-16)** — `services/salaryApi.js`:
  `fetchSalaryConfigApi(userEmail)` (`GET /api/salary?userEmail=...`). Used by employee salary
  screens to fetch company-wide + per-employee payroll overrides from MySQL.
- **User sync API** — backend `POST /api/users/sync` (`src/routes/userRoutes.js`) mirrors
  AsyncStorage user accounts into MySQL `users`/`companies` (FK-safe upsert, company provisioning,
  manager-email resolution) so task foreign keys resolve before task creation.
- **`utils/attendanceStats.js`** — absence derivation helpers: `PUNCH_DUTY_ROLES`,
  `isWeekday`, `attendanceTrackingStart`, `elapsedWorkdaysInMonth`, `getUnexcusedAbsentDays`,
  `isOnApprovedLeave`. Derives unexcused absences from elapsed workdays minus present/paid-leave
  days (no stored ABSENT rows).

## 9. Seed Data Highlights (`src/data/seedData.js`)

- Company identity fields (`SEED_COMPANY.name/enterpriseId/mainCampus/timezone`) start **empty** —
  each company sets them from the Admin "Company Profile" screen; dashboard shows a setup prompt
  until `company.name` is set. Numeric geofence/payroll defaults remain (functional, not branding).
  ("Acme Tech Solutions" / "WMS-PK-982" demo branding removed from splash, login, dashboard, and
  company profile screen.)
- Departments: **REMOVED.** `SEED_DEPARTMENTS` deleted; users are typed by ROLE only
  (EMPLOYEE / MANAGER / HR / ADMIN / CLIENT). Directory groups by role; the Employee Form has no
  department picker; `usersSlice` no longer holds department state/actions; the
  DepartmentManagement screen + navigation entry are deleted; dashboard has no Departments KPI.
  (Class-component showcase now rests solely on `client/ProfileSettingsScreen`.)
- Demo users: **REMOVED.** `SEED_USERS` no longer exists; AsyncStorage `USERS` seeds as `[]`.
  The only accounts are the hardcoded Super Admin + Company Admins created by it + users those
  admins provision (each real user carries a `companyId`). All demo-email/name fallback strings
  (`usman@acmetech.com`, `|| 'Ali Raza'`, etc.) were neutralized across screens.
- **Manager-facing seeds removed (2026-10-19):** `SEED_ATTENDANCE`, `SEED_LEAVES` and `SEED_TASKS`
  are now `[]`; `SEED_REQUIREMENTS` has been removed entirely. So tickets `#TKT-101..104`, the salary
  example (Ali Raza net 161,500 PKR / company payroll 436,500 PKR) and `SEED_HR_TICKETS` timelines are
  the only demo data left. Attendance/leave/task/requirement screens therefore open with their empty
  states until a real user punches in, applies, assigns or creates something (MySQL-backed).
- "Today" in `DatePickerModal` is still fixed at **Oct 18, 2026** (app-wide date convention); the
  manager screens I changed default their own date fields/deadlines from the real device date.

## 10. Known Caveats / Tech Debt

- The Redux theme flag and `@wms_theme_preference` persist, but the auth session is in-memory only -
  reloading returns to Login. MySQL persists users/companies/tasks/requirements/logs/leaves/tickets/
  attendance/salary; a few legacy HR screens still use AsyncStorage.
- Passwords are plaintext in MySQL; Super Admin credentials are hardcoded in `superAdminConfig.js` (fine
  for a course project).
- Deleting a Company Admin removes the MySQL `users` row, but an already-open session of theirs persists
  until logout.
- All image assets are 1x1-px placeholder stubs (blueprint lists required real images).
- `@expo/vector-icons` installed but unused; some dashboard figures hardcoded rather than derived.
- No TypeScript, no tests, no CI, no `.env`; Android only (no ios/).
- `@react-native-firebase/app` and `@react-native-firebase/firestore` are listed in
  `package.json` (added 2026-11-16) but are **not yet wired into any screen** — Firebase is
  not currently used by the app.
- app.json name (`workspaceManagement_frontend`) differs from package.json name (`com.workspaceManagement`)
  and android applicationId (`com.workspacemanagement`).

## 11. Conventions

- Plain JS + ES6 (strict `===`, spread updates), single quotes, arrowParens avoid, trailing commas (prettier).
- ESLint: `extends '@react-native'`.
- Screens are self-contained; shared UI in `src/components/common`; cross-cutting logic in `src/utils`.
- Role colors/themes come from `permissions.js` → `ROLE_THEMES`, consumed via `useTheme()`.
- New domain features generally mean: seed entry + slice + (optional) service wiring + role screen(s)
  + blueprint permission check.

---

## 12. Backend (`workspaceManagement_backend`)

- **Stack:** Node.js + Express 5, `mysql2/promise` connection pool, `cors`, `dotenv`,
  `nodemon` (dev). Entry `server.js` → `src/app.js`; config in `.env` (gitignored, see
  `.env.example`). Listens on **:5000**.
- **Database:** MySQL 8.4.7 (WAMP), database `workspace_management`. Schema:
  `src/schema/wms_schema.sql` (14 tables); `hr_tickets` has `event_date DATE NULL` and a widened
  `status` enum (`OPEN`/`APPROVED`/`IN_PROGRESS`/`RESOLVED`/`REJECTED`), `schedule` times are
  `TIME`, and `attendance_logs` has `distance_meters DECIMAL(8,1)`. `leave_requests` has
  `manager_review_comment`, `reviewed_by_email` and `reviewed_at` for manager decisions; existing
  databases need `src/manager/manager_upgrade.sql` once (it also adds the older
  `attendance_logs.distance_meters` column). Demo data:
  `src/schema/demo_seed.sql` (company `CO-001` "Global Research Trends" + users `admin@grt.com`,
  `manager@grt.com`, `hr@grt.com`, `employee2@grt.com`, `client@grt.com`, all password `123456`;
  demo tickets `TKT-101` (OPEN) / `TKT-102` (RESOLVED) with HR replies for `employee2@grt.com`;
  shift window 09:00–17:00; historical punch `al-001` for `employee2@grt.com`).
- **Auth API:** `POST /api/auth/login` body `{ email, password }` → `{ success, user }` (the
  hardcoded Super Admin is handled client-side; otherwise looks up MySQL `users` joined with
  `companies` and manager info); `PUT /api/auth/profile` updates name/email/phone/avatarKey. No JWT
  — the client keeps the returned user in memory.
- **Super Admin API:** `GET /api/super-admin/stats`, `GET|POST /api/super-admin/admins`,
  `DELETE /api/super-admin/admins/:email` (create is transactional: `companies` + `ADMIN` user).
- **Company Admin API:** `GET|PUT /api/admin/company/:companyId`, `GET /api/admin/users[/:companyId]`,
  `POST /api/admin/users`, `PUT /api/admin/users/:email`, `PATCH /api/admin/users/:email/status`.
- **Mounted routes:** `src/app.js` mounts `/api/auth`, `/api/super-admin`, `/api/admin`,
  `/api/tasks`, `/api/users`, `/api/leaves`, `/api/tickets`, `/api/attendance`, `/api/salary`,
  `/api/requirements`, `/api/manager`; `config/db.js` exports `{ pool, testConnection }` and all
  modules destructure `{ pool }`.
- **User Sync API** — `routes/userRoutes.js` → `POST /api/users/sync` body `{ users: [...] }`
  mirrors AsyncStorage user accounts into MySQL `users`/`companies` (FK-safe upsert, company
  provisioning, manager-email resolution) so task foreign keys resolve before task creation.
- **Requirement API** — `routes/requirementRoutes.js` → `GET /api/requirements` lists a client's
  requirements (`listByClient`, filtered by `clientEmail` query param); `POST
  /api/requirements/:id/replies` appends a client clarification reply (`addReply`).
- **Salary API** — `routes/salaryRoutes.js` → `GET /api/salary` returns company-wide +
  per-employee salary config (`getSalaryConfig`, filtered by `userEmail` query param).
- **Task API (Manager/Employee):**
  - `GET /api/tasks?companyId=...&assignedToEmail=...` -> `{ tasks: [...] }` (newest first; includes
    `priority`, `is_milestone_synced`, `created_at`, assignments and logs).
  - `GET /api/tasks/:id` -> `{ task }`.
  - `POST /api/tasks` body `{ createdByEmail, title, description, priority, internalDeadline,
    clientDeadline, assignedToEmails }` -> 201 `{ task }`; validates creator/assignees against MySQL
    `users`, inserts task + assignments + initial log.
  - `PATCH /api/tasks/:id` (title/description/priority/deadlines/assignees + author note),
    `PATCH /api/tasks/:id/status` (`status` / `progressPercent` / `note`),
    `PATCH /api/tasks/:id/milestone-sync` (`isSynced`), `POST /api/tasks/:id/logs` (`note`).
    Each returns the refreshed `{ task }` and writes `task_logs.author_name` / microsecond timestamp.
  - Schema support: `tasks.priority`, `tasks.is_milestone_synced`, `tasks.created_at`,
    `task_logs.author_name`, `task_logs.created_at DATETIME(6)`; existing DBs need
    `src/schema/tasks_upgrade.sql`.
- **Employee API (Request Leave):**
  - `GET /api/leaves?userEmail=...` → `{ data: [ { id, userEmail, startDate, endDate,
    reason, status, daysCount } ] }` (newest first).
  - `POST /api/leaves` body `{ userEmail, startDate, endDate, reason }` → 201 created
    leave (`status: PENDING`). Validates dates, requires a reason, 404 for an unknown user,
    409 for an overlapping non-rejected leave.
  - `GET /api/health` → DB connectivity check.
  - Layering: `routes/leaveRoutes.js` → `controllers/leaveController.js` →
    `services/leaveService.js` → `config/db.js`; `utils/asyncHandler.js` +
    `utils/httpError.js` propagate errors.
- **Manager API (new, folder `src/manager/`):**
  - Requirements: `GET /api/manager/requirements?authorEmail=...`;
    `POST /api/manager/requirements`; `PATCH|DELETE /api/manager/requirements/:id`;
    `POST /api/manager/requirements/:id/milestones`;
    `PATCH|DELETE /api/manager/requirements/:id/milestones/:milestoneId`;
    `POST /api/manager/requirements/:id/broadcasts`.
  - Team leaves: `GET /api/manager/leaves?managerEmail=...`;
    `PATCH /api/manager/leaves/:id/approve|reject` body `{ managerEmail, comment }`
    (comment required; stores reviewer + timestamp + overlap check).
  - Team attendance: `GET /api/manager/attendance?managerEmail=...&date=YYYY-MM-DD`
    (one aggregated record per direct report).
  - Layering: `manager/managerRoutes.js` → `manager/managerController.js` →
    `manager/managerService.js` → `config/db.js`. Existing DBs need
    `src/manager/manager_upgrade.sql` for the leave-review columns.
- **Employee API (HR Support Tickets):**
  - `GET /api/tickets?userEmail=...` → `{ data: [ { id, userId, userName, subject, explanation,
    date, status, createdAt, timeline: [ { sender, time, createdAt, message } ] } ] }`
    (newest first; `createdAt` is epoch-ms so `timeAgo` works).
  - `POST /api/tickets` body `{ userEmail, subject, description, eventDate }` → 201 created
    ticket (`status: OPEN`, generated `TKT-###`) plus its initial timeline message. Validates
    subject (≤200), description, `eventDate` (YYYY-MM-DD); 404 unknown user.
  - `POST /api/tickets/:ticketId/messages` body `{ authorEmail, message }` → 201 updated ticket.
    Owner-only (403 otherwise); 400 for a closed ticket (`RESOLVED`/`REJECTED`).
  - Layering: `routes/ticketRoutes.js` → `controllers/ticketController.js` →
    `services/ticketService.js`.
- **Employee API (Check-In / Check-Out attendance):**
  - `GET /api/attendance?userEmail=...` → `{ data: [ grouped-by-date logs ] }` (newest first; one
    row per day with first check-in + last check-out). Still used by the salary screens.
  - `GET /api/attendance/status?userEmail=...` → `{ data: { company, schedule, today, logs } }`;
    `company` carries `geofenceLat/geofenceLng/geofenceRadiusM`, `schedule` is
    `{ startTime, endTime }` or null, `today` is `{ date, checkInTime, checkOutTime }` or null.
  - `POST /api/attendance/check-in` body `{ userEmail, latitude, longitude }` → 201 with the same
    payload. Server-side Haversine check (403 outside radius), late check-in 400 after
    `start_time`, duplicate 409.
  - `POST /api/attendance/check-out` body `{ userEmail, latitude, longitude }` → 201 with the same
    payload. 400 without a check-in or before `end_time`, 409 already checked out.
  - Layering: `routes/attendanceRoutes.js` → `controllers/attendanceController.js` →
    `services/attendanceService.js` (also exports `calculateDistance`). The demo `schedule` is
    09:00–17:00 and `al-001` is a historical punch for `employee2@grt.com`.
- **Single leave type:** the annual/sick split was removed from the employee UI; a request
  carries no `type`. History renders a generic "Leave Request" label.
- **Not yet built:** JWT/session tokens (the API trusts client-provided identifiers), HR ticket
  management (status changes / HR replies), HR attendance views, and the remaining HR/client
  domains. The HR screens (`HRTicketListScreen`, `HRTicketDetailScreen`) still read `@wms_tickets`;
  HR attendance (`CompanyAttendanceScreen`, `SalaryEstimatesScreen`) still reads `@wms_attendance`.
  Manager requirements, team leaves and team attendance are fully DB-backed through
  `/api/manager`.

---

## Changelog (append every change/pull/merge on `Umar`)

- **2026-12-06** — **Manager backend moved into its own simple folder; manager requirements, team
  leaves and team attendance are fully MySQL-backed.**
  - New `workspaceManagement_backend/src/manager/`: `managerRoutes.js` → `managerController.js` →
    `managerService.js`, plus `managerHelpers.js`, `manager_upgrade.sql` and a short README. Mounted
    at `/api/manager`; shared client/employee routes stay in their original files.
  - Manager endpoints: requirements (list/create/update/delete, milestones, broadcasts), team
    leaves (list/approve/reject with required comment + reviewer/timestamp) and team attendance
    (one aggregated record per direct report per day).
  - Frontend: manager APIs now call `/api/manager/...`; shared manager logic lives in
    `src/screens/manager/helpers/`. Deleted the unused AsyncStorage `requirementService.js`, removed
    `@wms_requirements` / `SEED_REQUIREMENTS`, and removed unused helper exports.
  - Applied `src/manager/manager_upgrade.sql` to the live DB (leave-review columns + missing
    `attendance_logs.distance_meters`). Smoke-tested create/toggle/broadcast/lifecycle requirement,
    approve/reject leave (409 on re-decide) and team attendance aggregation against MySQL; temp rows
    cleaned up. Backend `node --check` and Babel parse on all changed frontend files pass.

- **2026-12-06** — **Employee selfie verification for attendance (new feature).**
  - **Frontend (`AttendanceActionScreen.js`):** When an employee is inside the office geofence,
    tapping the punch button opens a selfie prompt (Take Selfie / Cancel). Cancelling aborts
    attendance. Taking a selfie opens the front camera via `react-native-image-picker` (`launchCamera`,
    `cameraType: 'front'`, photo only). The captured image is shown in a preview with Replace /
    Mark Attendance / Cancel options. "Mark Attendance" sends multipart/form-data (selfie image +
    userEmail + latitude + longitude) to the backend selfie endpoints.
  - **Frontend (`attendanceApi.js`):** Added `checkInToShiftWithSelfie` and `checkOutOfShiftWithSelfie`
    using `fetch` with `FormData` (no JSON content-type) to `/attendance/check-in/selfie` and
    `/attendance/check-out/selfie`. Existing JSON-based APIs unchanged.
  - **Frontend (`AndroidManifest.xml`):** Added `android.permission.CAMERA`.
  - **Backend (`package.json`):** Added `multer` for multipart file uploads.
  - **Backend (`routes/attendanceRoutes.js`):** Added `POST /check-in/selfie` and
    `POST /check-out/selfie` with `upload.single('selfie')` multer middleware. Images stored under
    `uploads/selfies/`.
  - **Backend (`controllers/attendanceController.js`):** Added `checkInWithSelfie` and
    `checkOutWithSelfie` — validate geofence (same as regular punch), require the uploaded file,
    store relative selfie path via `createPunchWithSelfie`.
  - **Backend (`services/attendanceService.js`):** Added `createPunchWithSelfie` — inserts into
    `attendance_logs` with `selfie_path`.
  - **Backend (`app.js`):** Serves `/uploads` statically so stored selfies are accessible.
  - **Backend (`wms_schema.sql`, `tasks_upgrade.sql`):** Added `selfie_path VARCHAR(500) NULL`
    column to `attendance_logs`.

- **2026-12-06** — **Employee attendance combined with real-life location (commit `876e13b`).**
  - `AttendanceActionScreen.js`: attendance now uses the employee's real GPS location via
    `@react-native-community/geolocation`, calculating Haversine distance against the company
    geofence from `fetchAttendanceStatus`. Punch is blocked outside radius and for
    late/early shift violations.
- **2026-12-06** — **Map added on employee side for real-location attendance (commit `0ce78c6`).**
  - `AttendanceActionScreen.js`: added WebView + Leaflet map showing office geofence circle,
    user location dot (green inside / red outside), radius legend, center-office and center-user
    controls, GPS telemetry overlay, and force-refresh button.
  - `package.json`: added `@react-native-firebase/app` ^27.2.0 and `@react-native-firebase/firestore`
    ^27.2.0 (Firebase not yet wired into any screen).
  - `android/app/src/main/AndroidManifest.xml`: added 2 lines (map/location-related).
- **2026-12-06** - **Admin campus geofence now picked on real Google Maps (replaces fake image + tap math).**
  - Added `react-native-maps` (^1.29.11, Google provider). New
    `src/components/common/MapLocationPickerModal.js`: full-screen map; tap / POI tap / draggable pin,
    "Use My Location" (runtime `PermissionsAndroid` + `onUserLocationChange`), Map/Satellite/Hybrid,
    radius input with a to-scale `Circle`, reverse-geocoded address via `addressForCoordinate`.
  - `CompanyProfileScreen`: lite-mode Google map preview of the saved geofence (placeholder when unset),
    picker result fills lat/lng (6 dp)/radius and suggests the campus name; save now refuses invalid
    coordinates instead of silently falling back to Lahore `31.5204, 74.3587`.
  - Android: `ACCESS_FINE/COARSE_LOCATION` permissions; `com.google.android.geo.API_KEY` meta-data from
    the `googleMapsApiKey` manifest placeholder, read in `app/build.gradle` from `android/local.properties`
    `GOOGLE_MAPS_API_KEY` (or env var) so the key is never committed. Setup:
    `documentation/google maps setup.md`.
  - Backend unchanged: `adminController` still returns Lahore defaults when `geofence_lat/lng` are NULL.

- **2026-11-18** - **Resolved the `Manager` merge `1e01742` (10 keep-both files) and moved tasks to the single MySQL database.**
  - Restored Manager's canonical task router/client/`MyTasksScreen`, removed the duplicated bootstrap and
    JSON fragments in `server.js` / `db.js` / `package.json` / `package-lock.json` / `.env.example`.
  - `taskApi.js` now reads the company roster from `fetchCompanyUsersApi(companyId)`; every task call
    takes `companyId` (no AsyncStorage users/session/task sync). ManagerDashboard/TaskManagement/
    TaskDetail/MyTasks/EmployeeDashboard pass it; employee dashboard uses `loadMyTasks` + backend leaves.
  - Applied live `tasks.priority` / `is_milestone_synced` / `created_at` and `task_logs.author_name`
    migrations and updated `tasks_upgrade.sql`; `wms_schema.sql` already had the union schema.
  - Verified: backend `node --check`, Babel parse on changed frontend files, live MySQL task
    create/list/status/log/milestone-sync smoke test (temp task cleaned up), and no conflict markers.

- **2026-11-15** — **Resolved the `Samer` → `merge_Umar_Samer_Manal` merge conflicts (server.js, config/db.js, opencodeContext.md).**
  - `server.js`: removed the duplicated second Express bootstrap carried over from `Samer`; kept the
    `dotenv` + `pool.query('SELECT 1')` boot check, `app.listen(PORT)` and `module.exports = app`.
  - `src/config/db.js`: removed the stray `});` and duplicate default export; single
    `module.exports = { pool, testConnection }`.
  - `src/app.js`: mounts Samer's `/api/auth`, `/api/super-admin`, `/api/admin` routes and accepts
    `10mb` JSON bodies (avatar/profile payloads); all services now import `{ pool }` from the shared
    config.
  - Reconciled this context file's auth/users/company statements with Samer's MySQL integration and
    verified: `node --check` on every backend JS file; live 200s for `/api/health`,
    `/api/attendance/status`, `/api/leaves`, `/api/auth/login`, `/api/super-admin/stats`,
    `/api/admin/users/CO-001`; Babel parse OK on all 9 frontend files changed by the merge.
  - End-to-end MySQL smoke test passed (50/50 checks): Super Admin login + create/delete Company
    Admin (`companies` + `ADMIN` rows written), Company Admin login/profile save/provision
    EMPLOYEE-MANAGER-HR-CLIENT/deactivate-reactivate/update, all four new logins, employee profile +
    leave + ticket writes and task/salary/attendance reads, and client requirement reads. Temp
    company/users/rows were removed afterwards; the pre-existing `CO-938 Softec` admin was left intact.
- **2026-11-15** — **MySQL Backend Integration for Auth, Super Admin, and Company Admin + Admin Portal Fixes.**
  - **Backend (`workspaceManagement_backend/`):**
    - Configured Express server (`server.js`), `.env`, and `mysql2/promise` connection pool (`src/config/db.js`) targeting `wms_schema.sql` (`companies` and `users` tables).
    - `src/controllers/authController.js` & `src/routes/authRoutes.js`: `POST /api/auth/login` (checks hardcoded Super Admin or queries MySQL `users` joined with `companies` and manager info) and `PUT /api/auth/profile` (updates name, email, phone, avatarKey in `users`).
    - `src/controllers/superAdminController.js` & `src/routes/superAdminRoutes.js`: `GET /api/super-admin/stats`, `GET /api/super-admin/admins`, `POST /api/super-admin/admins` (transactional creation of `companies` + `ADMIN` row in `users`), and `DELETE /api/super-admin/admins/:email`.
    - `src/controllers/adminController.js` & `src/routes/adminRoutes.js`: `GET /api/admin/company/:companyId`, `PUT /api/admin/company/:companyId` (updates company profile, single Main Campus geofence coordinates/radius, and payroll deduction rates), `GET /api/admin/users`, `POST /api/admin/users`, `PUT /api/admin/users/:email`, and `PATCH /api/admin/users/:email/status`.
  - **Frontend Services & Screens (`workspaceManagement_frontend/`):**
    - Added `src/services/api.js` HTTP client for Auth, Super Admin, and Company Admin endpoints.
    - Updated `AuthContext.js`, `SuperAdminDashboardScreen.js`, `CompanyAdminsScreen.js`, `companyService.js`, `AdminDashboardScreen.js`, `CompanyProfileScreen.js`, `EmployeeDirectoryScreen.js`, and `EmployeeFormScreen.js` to persist and read from the MySQL backend instead of `AsyncStorage`.
    - Fixed Admin role bug in `EmployeeFormScreen.js` and `EmployeeDirectoryScreen.js`: Company Admins can no longer create another `ADMIN` user (only `EMPLOYEE`, `MANAGER`, `HR`, `CLIENT`).
    - Simplified geofence configuration in `CompanyProfileScreen.js`: removed multi-campus presets (`CAMPUS_PRESETS`) and standardized on a single **Main Campus** (`mainCampus`, `officeLatitude`, `officeLongitude`, `geofenceRadiusMeters`).

- **2026-11-15** — **Employee Check-In/Check-Out attendance migrated to the MySQL backend (DB geofence + shift window).**
  - **Schema:** `schedule.starting_time`/`ending_time` changed `DATE` → `TIME`; added
    `attendance_logs.distance_meters DECIMAL(8,1) NULL` in `wms_schema.sql` and applied the
    equivalent `ALTER TABLE`s to the live DB.
  - **Demo data:** idempotent `schedule` row for `CO-001` (09:00–17:00) and historical punch
    `al-001` (`employee2@grt.com`, 2026-10-18 09:00, 14.2 m).
  - **Backend:** `attendanceService` now exposes `findUserByEmail`, `getCompanySchedule`, `getDbNow`,
    `getPunchesForDate`, `createPunch`, grouped `listAttendanceByUser` (first in / last out per day)
    and `calculateDistance`; `attendanceController`/`attendanceRoutes` add `GET /status`,
    `POST /check-in`, `POST /check-out`. The server validates the Haversine radius (403), late
    check-in after `start_time` (400), early check-out before `end_time` (400), duplicate punches
    (409) and missing check-in (400). Verified 200/201/400/403/409 paths; test punches deleted and
    the demo shift window restored afterwards.
  - **Frontend:** `attendanceApi.js` adds `fetchAttendanceStatus`, `checkInToShift`,
    `checkOutOfShift`. `AttendanceActionScreen` now loads the company geofence/radius, shift window
    and today's punches from the API (mount + focus), feeds the geofence into the GPS reducer, shows
    a completed state, and punches through the backend. `EmployeeDashboardScreen` (already calling
    `fetchMyAttendance`) drops a dead local variable; HR/Manager attendance remains on AsyncStorage.
    `node --check` + Babel parse OK.
- **2026-11-15** — **Employee HR support tickets migrated from AsyncStorage to the MySQL backend + demo tickets.**
  - **Schema:** added `hr_tickets.event_date DATE NULL` and widened `status` to
    `ENUM('OPEN','APPROVED','IN_PROGRESS','RESOLVED','REJECTED')` in `wms_schema.sql`; applied the
    equivalent `ALTER TABLE` to the live `workspace_management` DB.
  - **Demo data:** appended idempotent tickets `TKT-101` (OPEN) and `TKT-102` (RESOLVED) for
    `employee2@grt.com`, each with an initial employee message + an HR reply in `ticket_messages`.
  - **Backend:** new `routes/ticketRoutes.js` → `controllers/ticketController.js` →
    `services/ticketService.js`, mounted at `/api/tickets`. `GET` lists a user's tickets with
    timeline (epoch-ms `createdAt`), `POST` creates an `OPEN` ticket with a generated `TKT-###` id +
    initial message in one transaction, `POST /:ticketId/messages` appends an owner-only reply and
    rejects closed tickets. Verified 201/403/400/404 paths and cleaned up the test ticket.
  - **Frontend:** new `src/services/ticketApi.js` (`fetchMyTickets`, `createHrTicket`,
    `sendTicketMessage`). `MyHRTicketsScreen` and `MyHRTicketDetailScreen` now load/submit/reply
    through the API (mount + focus reload, loading/error states, submit/send spinners, cleared form
    on success); status tags handle `IN_PROGRESS`/`REJECTED`. `ticketService.js` +
    `@wms_tickets` now serve only the HR screens (HR backend not built).
  - `node --check` OK on the backend files; Babel parse OK on the 3 frontend files.
- **2026-11-15** — **Employee backend started: MySQL database + Request Leave migrated off AsyncStorage (single leave type).**
  - **Database:** created `workspace_management` by running `workspaceManagement_backend/src/schema/wms_schema.sql`
    once (14 tables). Added `src/schema/demo_seed.sql` (idempotent) seeding company `CO-001` "Global Research Trends"
    and users `admin@grt.com`, `manager@grt.com`, `hr@grt.com`, `employee2@grt.com`, `client@grt.com`
    (all password `123456`) so the `users`/`companies` FKs are satisfiable before Admin provisioning moves to the backend.
  - **Backend scaffold:** `workspaceManagement_backend` now has `server.js` (dotenv + DB check + listen on :5000),
    `src/app.js` (cors/json/health/404/error middleware), `src/config/db.js` (mysql2 pool, `dateStrings: true`),
    `src/utils/asyncHandler.js`, `src/utils/httpError.js`, and a layered leaves module
    (`routes/leaveRoutes.js` → `controllers/leaveController.js` → `services/leaveService.js`).
  - **API:** `GET /api/leaves?userEmail=...` (own requests, newest first, computed `daysCount`),
    `POST /api/leaves` (creates `PENDING`; validates date format/order + reason; 404 unknown user;
    409 overlapping non-rejected leave), `GET /api/health`. Added `mysql2`, `.env`/`.env.example`, and
    `start`/`dev` npm scripts. Verified end-to-end with PowerShell HTTP calls.
  - **Frontend:** new `src/services/apiClient.js` (fetch wrapper, `API_BASE_URL = http://10.0.2.2:5000/api`)
    and `src/services/leaveApi.js` (`fetchMyLeaves`, `submitLeaveRequest`). `MyLeaveRequestsScreen` now
    loads/submits through the API (mount + focus reload, loading/error states, submit spinner), removed the
    Annual/Sick leave-type chips and the `type` field, defaults dates to today/tomorrow and the reason to empty,
    and shows a generic "Leave Request" label in history. Manager `TeamLeaveRequestsScreen` and
    `leaveService.js` left on AsyncStorage (manager backend not built).
  - Babel-parse OK on the 3 frontend files; `node --check` OK on all 8 backend JS files.
- **2026-10-23** — **Removed the `HeaderBar` status-pill feature and other dead code.**
  - `components/common/HeaderBar.js`: deleted the `React.createElement` status pill plus the
    `statusText` / `statusColor` / `showStatus` props and the `statusPill` / `statusDot` / `statusText`
    styles.
  - `HeaderBar` now wraps in `SafeAreaView` (`edges={['top']}`, additive) instead of computing
    `useSafeAreaInsets`; container uses `paddingVertical: 10` and no fixed height.
  - Admin hamburger simplified to `navigation.dispatch(DrawerActions.openDrawer())`; the dead
    `navigation.openDrawer()` branch was removed (admin screens are nested inside the drawer's stack).
  - `DatePickerModal`: removed the unused `minDate` / `maxDate` props (never read internally and never
    passed by the 7 screens that use the modal). `initialDate` / `title` defaults kept as safe fallbacks.
  - `AppInput`: removed the unused `rightIcon` / `onRightIconPress` props + right-icon branch, and the
    never-passed `style` / `inputStyle` props (0 of 47 usages). Password-eye toggle and locked-input
    features are still used.
  - Removed the now-meaningless `showStatus={false}` from the 5 dashboards (`Admin`, `Client`, `HR`,
    `Manager`, `SuperAdmin`) and `CompanyAdminsScreen`; removed `statusText="ON-PREMISE"` /
    `statusColor` from `EmployeeDashboardScreen`. No status pill renders anywhere now.
  - Also removed dead `onBackPress` / `onProfilePress` props (never passed by any screen); back always
    calls `navigation.goBack()`, avatar always routes by role.
  - `Icon.js`: dropped 21 unused glyphs (60 → 39); removed the dead `create` icon usages from
    `TaskDetailScreen` and `MyTasksScreen` (text labels kept).
  - Verified: no `showStatus` / `statusColor` / `onBackPress` / `onProfilePress` refs remain; Babel
    parse OK on edited files; `HeaderBar` has no unused styles.
- **2026-10-19** — **`company` removed from Redux; the company profile now lives in AsyncStorage.**
  - New `services/companyService.js` (`loadCompanyProfile` / `saveCompanyProfile`, read → merge → write →
    return). `store/index.js` is now **`theme` only** and `store/slices/companySlice.js` is **deleted**.
  - `AuthContext` no longer hydrates the profile into Redux on boot (that `dispatch(updateCompanyProfile(...))`
    block and the now-unused `useDispatch` import were removed) — AsyncStorage is the single source of truth.
  - `AdminDashboardScreen`: reads the org card from local state via `loadCompanyProfile()` on mount + focus
    (dropped `useSelector`). `CompanyProfileScreen`: seeds its form with `loadCompanyProfile()` on mount and
    saves with `await saveCompanyProfile(payload)` (dropped `useDispatch`/`useSelector`/`storageService`).
  - Unchanged: client `ProfileSettingsScreen` already read `@wms_company` directly; `SEED_COMPANY` + the
    `@wms_company` seed key are untouched.
  - Verified: no `state.company` / `companySlice` / `updateCompanyProfile` references remain; Babel walk
    **TOTAL FILES 70, FAILURES 0**; Metro bundle writes successfully.
- **2026-10-19** — **Theme moved out of `ThemeContext` into Redux; `ThemeContext` deleted.**
  - New `store/slices/themeSlice.js` holds `{ isDark }` with a `setDarkMode` action; `store/index.js` is
    now `company` + `theme` (2 slices).
  - New `src/hooks/useTheme.js` is a drop-in replacement for the old context hook — it returns the same
    `{ isDark, toggleTheme, getRolePalette }` (theme via `useSelector`, `toggleTheme` persists to
    `@wms_theme_preference` through `storageService`, `getRolePalette` rebuilt from `ROLE_THEMES`). The
    shape is unchanged, so no screen body changed — only the import path moved for **44 files**
    (`context/ThemeContext` → `hooks/useTheme`).
  - `App.js`: `ThemeProvider` replaced by a small `ThemeBootstrap` (inside `Provider`) that restores the
    saved theme once; `ThemedStatusBar` reads `isDark` from the hook. Nesting is now
    `Redux Provider → ThemeBootstrap → AuthProvider → SafeAreaProvider → ThemedStatusBar + AppNavigator`.
  - `src/context/ThemeContext.js` **deleted**; `AuthContext` remains, so the Context concept is still used.
  - Cleaned the literal `(ThemeContext)` labels on the 5 profile screens + the `superAdminConfig.js`
    comment (client `ProfileSettingsScreen`'s class-component toggle was never context-based).
  - Verified: no `context/ThemeContext` imports remain; Babel walk **TOTAL FILES 70, FAILURES 0**; Metro
    bundle writes successfully.
- **2026-10-19** — **Resolved the `merge_Umar-2_Manal` conflict-resolution artifacts and audited Manal's changes for compatibility.**
  - Merge commit `e1bd7b2` (parents: `acbfa53` Umar-2, `ca2db91` origin/Manal) had a bad "Accept both
    changes" in `src/screens/employee/EmployeeDashboardScreen.js`: duplicate `activeTask` declaration
    (Babel parse error) and Manal's `calculateSalaryEstimate(...)` call with **no import** (would have
    been a runtime crash).
  - **Fix kept our Umar-2 versions** of `activeTask` (with the deliberately-left demo fallbacks
    `|| 'TSK-408'`) and `todayLog` (`|| 'EMP-089'`); deleted Manal's duplicate line 44. Added
    `calculateSalaryEstimate` to the `utils/salaryCalculator` import (line 15).
  - **Kept Manal's real-data salary/attendance logic** on the employee dashboard: `salaryConfig`
    selector (`state.salary` → `overrides`/`companyWide` — verified against `salarySlice.js`),
    `monthPrefix`/`monthLabel`, `recentLogs` (real punch history replacing hardcoded "Oct 15" rows),
    `myMonthLogs`, `presentDays`, `cfg`, `myEstimate` (real figure replacing hardcoded `161500`),
    and HR Support tile → `MyHRTickets` (route verified in `EmployeeNavigator.js:61`, matches our
    earlier "HR Support → HR Tickets" fix).
  - **Full audit of the other 24 merge-touched files — all compatible with Umar-2 work:**
    - `ticketsSlice.js` / `seedData.js`: `SEED_HR_TICKETS = []` and `SEED_SALARY_CONFIG.overrides = {}`
      (Manal removed HR demo seeds; matches our demo-removal direction; `storageService` still imports
      the now-empty arrays fine).
    - `salaryCalculator.js`: allowances term removed (`netSalary = S_base - D_total`); repo-wide grep
      confirms nothing reads `totalAllowances`/`allowanceItems` any more.
    - `attendanceSlice.js`: `overrideAttendance` now stamps real device date/time instead of hardcoded
      `'2026-10-12'`/`'09:02 AM'` defaults and fixes the bogus record lookup.
    - `DatePickerModal.js`: today-reference now real device date instead of hardcoded Oct 18, 2026.
    - `assets/images/index.js`: `evidenceSignoutSheet` key + `.jpg` deleted; `HRTicketDetailScreen`
      guards with `Boolean(ticket?.evidenceImageKey) && IMAGES[ticket.evidenceImageKey]`, and no
      runtime code sets that key anymore (old seeded tickets are gone).
    - `MyTasksScreen`/`MyLeaveRequestsScreen`/`MyHRTicketsScreen`: Manal removed the `EMP-089`/
      `TSK-408` fallbacks from those screens (harmless — `SEED_TASKS = []`, and `currentUser.id` is
      always set post-login); our dashboard fallbacks kept as agreed.
    - `WorkAndRequestsHubScreen`: Manal's `initialTab` param-clear improvement kept, but removed the
      **`useFocusEffect`** block (not an allowed concept in `concepts to be used.txt`; the identical
      `useEffect` on the same param already does the job) and the now-unused `useCallback` import.
    - Every selector used in merge-touched screens (`state.attendance/salary/leaves/tickets`) exists in
      the 5-slice store; `state.tasks`/`state.requirements` are **not referenced anywhere**; no screen
      is missing imports for `calculateSalaryEstimate`/`formatCurrency`/`timeAgo`/`loadTasks`.
    - `package-lock.json`: only a `"dev": true` flag added; `package.json` untouched. New doc
      `opencodeContext - manal.md` added by the merge (kept).
  - Full Babel walk: **TOTAL FILES 65, FAILURES 0.**

- **2026-10-19** — **Removed the dead "Privacy Enforced Scope" card from the manager requirement screen.**
  - Note: this was not a requirement in the list — it was a static card. It only ever rendered
    `activeReq.privateLinkedTasks`, a field that is initialised to `[]` in `addRequirement` and **never
    written anywhere** (no "link an internal task to a requirement" feature exists), so it permanently
    showed the placeholder "No internal tasks linked to this requirement yet." — demo content.
  - Removed the card block and its now-unused `privateTaskChipsRow` / `privateTaskChip` /
    `privateTaskText` styles from `RequirementCoordinationScreen.js`. The `privateLinkedTasks: []`
    field stays on the requirement model (harmless, keeps stored data compatible); nothing else read
    or rendered it. `privacyDesc` is kept — the broadcast card and empty-state still use it.
  - All 65 src files parse clean.
- **2026-10-19** — **Manager can remove a requirement (it disappears for the client too).**
  - Added `removeRequirement({ reqId })` to `src/services/requirementService.js` (filters and persists
    the list). `RequirementCoordinationScreen` now shows a circular minus button at the top-right of
    the active requirement card; clicking it opens an `Alert.alert` confirmation ("Remove {code} …
    Milestones, broadcasts and client replies will be deleted, and it will disappear from the client's
    dashboard"), calls `removeRequirement`, refreshes the list and clears the selected requirement.
    The header now uses `flexDirection: 'row', alignItems: 'flex-start'` with `flex: 1` on the text
    column; milestones reuse the same `minusBtn` style. Clients read from the same `@wms_requirements`
    storage, so the change propagates on their next focus.
- **2026-10-19** — **No automatic broadcast when a manager creates a requirement.**
  - Bug: `addRequirement` seeded every new requirement with an auto broadcast authored by
    "Engineering Management" ("Requirement created and scoped for …"), so the client's "Official
    Broadcasts" list always had an entry the manager never wrote.
  - Fix: `addRequirement` now stores `broadcasts: []` — only `publishBroadcast` ever adds broadcasts.
    Because that list can now genuinely be empty, the client screen shows a small empty note
    (`broadcastEmpty` style) like the manager's "Nothing published yet." one. No other logic changed;
    all 65 src files parse clean.
- **2026-10-19** — **Broadcasts and replies now show their real age (no more hardcoded "Just now").**
  - Bug: the client's requirement screen rendered the stored static string `{b.time}` ('Just now') for
    every broadcast, so even messages sent hours/days ago said "Just now", and the client's own
    messages showed no time at all. The manager's side relied on `cr.createdAt`, which replies saved
    before the previous fix did not have, so they also read as "Just now".
  - Fix: extracted the manager screen's helper into **`src/utils/timeAgo.js`** (`timeAgo(createdAt)` —
  the single implementation both sides now import); the client list renders `timeAgo(b.createdAt)` for
  management broadcasts and a new `timeAgo(cr.createdAt)` label on each of its own replies (new
  `replyHeaderRow` / `replyTime` styles); the manager screen imports the shared helper (local copy
  removed). `timeAgo` returns `''` when an entry has no timestamp, so legacy entries show no label
  instead of a wrong "Just now". `addRequirement`'s auto-created creation note now also stamps
  `createdAt` (it never had one, which is why it read "Just now" forever).
  - `ClientDashboardScreen`'s broadcast cards show no timestamp at all (unchanged, out of scope).
  - No new dependency; `src/utils/` files are the established pattern. All 65 src files parse clean.
- **2026-10-19** — **Client messages now visible to the manager on a requirement.**
  - Bug: the client's "Reply to Management Clarification" messages were saved correctly
    (`addClientClarificationReply` → `req.clarificationReplies`) but `RequirementCoordinationScreen`
    only ever rendered `targetReq.broadcasts`, so the conversation was one-way — manager → client
    showed up, client → manager vanished (data was there, nothing displayed it).
  - Fix: added a **"Client Replies ({code})"** list inside the same card as the broadcast history,
    rendering `targetReq.clarificationReplies` with the client's name, `timeAgo(cr.createdAt)` and the
    message body, plus an empty note; each target-client chip now shows its requirement's reply count
    (`{code} • 2 client replies`) so the manager can spot a reply even when another chip is selected.
    `addClientClarificationReply` now also stamps `createdAt: Date.now()` (same as `publishBroadcast`)
    so the time-ago label is real; the screen already reloads from AsyncStorage on focus.
  - No new concept/dependency (reused existing card/item styles + nested ternaries). Both files parse clean.
- **2026-10-19** — **Client can now open any requirement from "Other Requirements & Modules".**
  - Bug: in `MyRequirementsScreen` the "other" cards were plain `<View>`s (no `onPress`) and the
    details card was hardwired to `clientRequirements[0]`, so tapping another requirement did
    nothing — only the first (or latest) requirement ever displayed.
  - Fix: added `selectedReqId` state (same pattern as the manager's `RequirementCoordinationScreen`),
    `featuredReq = clientRequirements.find(r => r.id === selectedReqId) || clientRequirements[0]`
    (resource-safe fallback when a selected requirement disappears), and turned each "other" card
    into a `TouchableOpacity` calling `handleSelectRequirement(req.id)`. The card list updates
    automatically (`otherReqs` excludes whatever is featured), the previously featured requirement
    drops back into the list, and the `ScrollView` (now with a `useRef`) scrolls to the top so the
    switched requirement's milestones/broadcasts/reply box are visible immediately. A small
    "Tap to view details →" hint was added to the cards. Clarification replies follow the selected
    requirement (`handleSendClarification` already used `featuredReq`).
  - No new concept/dependency (`useState` + `useRef` + `TouchableOpacity` + template-free ternaries).
    File parses clean.
- **2026-10-19** — **Client profile now shows the real client account + admin-set organization (demo persona removed).**
  - Every client saw the same hardcoded persona: `ProfileSettingsScreen`'s local state seeded
    `representative: 'Zafar Ahmed'`, `orgName: 'Zafar Corp'`, `clientEmail: 'zafar@zafarcorp.com'`,
    `clientPhone: '+92 300 8899112'`, `tier: 'Enterprise Partner'`, and the avatar fell back to
    `IMAGES.dpClientZafar`. None of it existed on the client's actual user record.
  - `ProfileSettingsScreen` (class component) now reads its data from the two real sources:
    the account the Company Admin provisioned via `EmployeeFormScreen` (`currentUser.name` /
    `currentUser.email` / `currentUser.phone`, shown as `—` when empty) and the **Company Profile**
    name the admin saved on the Admin screen (`@wms_company`), read in `componentDidMount` into
    `state.orgName` (stack screen → fresh mount each visit). Demo state fields deleted.
  - Removed the fake "Enterprise Partner" tier tag **and** the "Account Tier" read-only row (the
    system has no tier field); `handleSignOut` alert now says `Sign out of {orgName}?`, and the
    avatar fallback now uses the shared `getAvatarSource` default instead of the "Zafar" demo DP
    (registry entry `dpClientZafar` left in place). Nothing else changed; file parses clean.
- **2026-10-19** — **Removed the fake "PARTNER TIER" badge from the Client dashboard.**
  - `ClientDashboardScreen` HeaderBar: dropped `statusText="PARTNER TIER"` / `statusColor` and set
    `showStatus={false}` (dropping the text alone would show HeaderBar's default pill `ONLINE`).
    Only screen that had that label; file parses clean.
- **2026-10-19** — **Client dashboard "Contract Deliverables Status" tiles are now real numbers.**
  - The four KPI tiles were hardcoded demo values (`1 Submitted / 2 In Progress / 1 Attention
    Required / 4 Completed`) that never changed — "Submitted" wasn't even a state the data model has.
  - `ClientDashboardScreen` now derives them from `clientRequirements` (the client-scoped list
    already loaded from AsyncStorage): **Total Requirements** = `length`; **In Progress** /
    **Awaiting Client** / **Completed** = counts of `lifecycleState` `'IN_PROGRESS'` /
    `'AWAITING_CLIENT'` / `'COMPLETED'` (the three states the manager cycles through via
    `requirementService.updateLifecycleState`). A client with no requirements sees four honest zeros.
  - Layout, colors, labels style and everything else on the screen untouched. File parses clean.
- **2026-10-19** — **Removed the "Leave Review & Approvals" navigation row from the Manager dashboard.**
  - `ManagerDashboardScreen` "Management Controls" list is now 3 rows (Assigned Team Attendance,
    Team Task Board & Dual Deadlines, Client Requirement Sync); the leave-approval row was a
    duplicate entry point into the same `Team & Leave` screen the attendance row already opens.
  - The `Team & Leave` screen, its route, and the pending-leave KPI on the dashboard are untouched —
    only the dashboard row was deleted. All 64 src files parse clean.
- **2026-10-19** — **Tasks & requirements removed from Redux entirely; AsyncStorage is now the
  single source of truth for both (loaded on demand).**
  - Why: the store was never rehydrated, so any requirement/task existed only in memory —
    creating one and reloading the app made it vanish. `@wms_tasks` / `@wms_requirements` were
    written at first-run seed (`[]`) but never read back.
  - **Deleted** `store/slices/tasksSlice.js` + `store/slices/requirementsSlice.js`;
    `store/index.js` is now **5 slices** (`company, attendance, salary, leaves, tickets`).
  - **New** `services/taskService.js` (later renamed `services/taskApi.js` when tasks moved to MySQL)
    — `loadTasks()` / `saveTasks()` over `@wms_tasks` plus the
    reducer logic moved verbatim into async mutations: `createTask` (bufferDays/hasConflict math),
    `editTask`, `updateTaskStatus`, `toggleMilestoneSync`, `addTaskLog`. Unused `rescheduleTask` /
    `resetTasks` dropped.
  - **New** `services/requirementService.js` — same pattern over `@wms_requirements`:
    `addRequirement` (keeps `clientId`/`clientEmail`), `toggleMilestone`, `addMilestone`,
    `removeMilestone`, `publishBroadcast` (stamps `createdAt`), `addClientClarificationReply`,
    `updateLifecycleState`; shared `recount()` keeps completed/total/progress % in sync; unused
    `resetRequirements` dropped. Every mutation does read → change → write → returns the fresh
    array, so screens just `setRequirements(await publishBroadcast({...}))`.
  - **Migrated all 8 consumer screens** off `useSelector`/`useDispatch` for these datasets:
    ManagerDashboard, TaskManagement, TaskDetail, RequirementCoordination, MyTasks,
    EmployeeDashboard, ClientDashboard, MyRequirements. Each keeps the list in local `useState`,
    loads on mount **and on `navigation.addListener('focus')`** (allowed concept; tab screens stay
    mounted so focus is what keeps them fresh), and gates the first render with an `isDataLoaded`
    flag so empty states/KPIs don't flash while storage is being read.
  - `TaskDetailScreen` also gained a graceful "task no longer exists" state (its render used an
    unguarded `task.assignedToNames`, which would have crashed on a truly empty list).
  - Kept in Redux untouched: attendance, leaves, tickets, salary, company (+ all their dispatch
    sites). `SEED_TASKS`/`SEED_REQUIREMENTS` stay `[]` purely so the first-run seed can write the
    keys. Verified: no `state.tasks`/`state.requirements`/slice imports remain anywhere, and all
    64 src files parse clean (Babel walk).
  - (Later done — see the "Theme moved out of `ThemeContext` into Redux" entry at the top: the
    `theme` value now lives in the Redux `theme` slice.)
- **2026-10-19** — **Manager now sees the broadcasts he publishes (author + time ago).**
  - Bug: the "Publish Client-Visible Progress Update" card had no output — a broadcast was dispatched
    and confirmed with an alert, but the requirement screen never rendered `broadcasts`, so the
    manager had no way to read back what he had sent.
  - `requirementsSlice.publishBroadcast`: now also stamps `createdAt: Date.now()` on each broadcast
    (`time: 'Just now'` kept so the client screens' existing `b.time` usage is untouched).
  - `RequirementCoordinationScreen`: new module-level `timeAgo(createdAt)` helper (→ `Just now`,
    `Xm ago`, `Xh ago`, else `D Mon, H:MM`, no library) and a "Published Broadcasts ({targetReq.code})"
    list directly under the publish button, rendered from `targetReq.broadcasts` — i.e. the same
    requirement the target chips point at, so a freshly published broadcast shows immediately.
    Each item shows the publisher (`b.author`, e.g. "Umar (Engineering Manager)"), the time-ago on
    the right, and the content; empty state before the first publish. New `broadcastHistory*` styles.
  - Client-facing `time`/author display and the publish flow itself are unchanged; no dependency or
    concept added. All 64 src files parse clean.
- **2026-10-19** — **Requirement milestones can be removed (minus button next to each milestone).**
  - `requirementsSlice`: new `removeMilestone({ reqId, milestoneId })` reducer filters the milestone
    out and then recalculates `completedMilestones` / `totalMilestones` / `progressPercent` (0% when
    none are left), mirroring the existing `toggleMilestone` bookkeeping; exported alongside the
    other actions.
  - `RequirementCoordinationScreen`: a circular minus button now sits at the end of every row in the
    "Client Deliverable Milestones" list (the row's `flex: 1` title keeps it right-aligned). It
    nests inside the row's toggle `TouchableOpacity`, so tapping the minus removes instead of
    ticking the milestone. `handleRemoveMilestone` shows an `Alert` confirm (Cancel / Remove,
    destructive) before dispatching. New `removeMilestoneBtn`/`removeMilestoneBtnText` styles.
  - Clients stay review-only: they simply see the shorter list and the recalculated progress on
    dashboard + Milestones tab. No dependency or concept added; all 64 src files parse clean.
- **2026-10-19** — **Requirement creation now picks the client from a dropdown; requirements are
  attached to (and only visible to) that client.**
  - `RequirementCoordinationScreen`: the free-text "Client Organization" `AppInput` is gone. In its
    place is a dropdown (select button + expandable option list) fed by `useEffect` →
    `storageService.getItem(STORAGE_KEYS.USERS)` filtered to `role === 'CLIENT'` **and the manager's
    `companyId`** (all clients if the manager has no company tag) — i.e. exactly the clients the
    Company Admin provisioned for that company. Each option shows name + email; loading, no-clients
    ("ask your Company Admin…") and "select a client…" placeholder states are handled.
  - Creating a requirement now requires a selected client and dispatches
    `organization = client.name`, `clientRepresentative = client.email || client.name`,
    `clientId`, `clientEmail` + the existing title/deadline; selection resets after save. The dead
    `orgChip*` styles left from the earlier chips removal were dropped.
  - `requirementsSlice.addRequirement`: stores `clientId`/`clientEmail` on the requirement; the demo
    defaults `organization = 'Zafar Corp'` / `clientRepresentative = 'Zafar Ahmed'` became `''`
    (a requirement can no longer silently attach to a fabricated client).
  - `ClientDashboardScreen`: renders only `requirements.filter(r => r.clientId === currentUser?.id)`
    with an empty-state card; header `subtitle` and welcome line now use `currentUser.name` instead
    of hardcoded "Zafar Corp".
  - `MyRequirementsScreen`: same `clientId` filter (featured = first match, already null-guarded),
    empty-state card for the list, clarification author and header subtitle now use `currentUser.name`.
  - Untouched on purpose: client dashboard KPI tiles still show the hardcoded demo counts
    (1 / 2 / 1 / 4) — separate leftover, unrelated to client attachment; `ProfileSettingsScreen`
    still seeds `orgName: 'Zafar Corp'` in its own local state; `DatePickerModal` still fixed to
    Oct 18, 2026.
  - No dependency/concept added (`useEffect` + AsyncStorage + ternaries/chips-style lists).
    All 64 src files parse clean.
- **2026-10-19** — **Unique email enforced when a Company Admin creates/edits a user.**
  - Problem: `EmployeeFormScreen` saved whatever email was typed, so two accounts (any roles) could
    share an email — and login resolves the first match only, silently locking the other account out.
  - `EmployeeFormScreen`: `handleSave` is now `async`; after the name/format checks it normalizes the
    email, re-reads the **full** `STORAGE_KEYS.USERS` list (not the company-scoped directory subset,
    so duplicates in another role, another company or the Super Admin's Company Admin accounts are
    caught), and refuses the save with a `Validation Error` alert if any stored `u.email` matches
    case-insensitively — excluding the record being edited (`u.id !== existingUser?.id`) so an
    unchanged email still saves. The old fire-and-forget persist IIFE became awaited `try/catch`
    with the same `console.warn`; success alerts unchanged.
  - Already correct elsewhere: `CompanyAdminsScreen.handleAddAdmin` already performed this exact
    role-agnostic check; self sign-up was deleted earlier. No other write path creates users.
  - No dependency or concept added (async/await + `storageService` + `Alert`, all already used).
    All 64 src files parse clean.
- **2026-10-19** — **Removed the fake `"TEAM ONLINE"` status badge from the Manager dashboard.**
  - `ManagerDashboardScreen`: `statusText="TEAM ONLINE"` + `statusColor="#1D4ED8"` replaced with the
    existing `showStatus={false}` prop (added earlier for the Admin dashboard). Dropping `statusText`
    alone was not enough because `HeaderBar` defaults it to `'ONLINE'`.
  - No other screen, prop or dependency touched; `HeaderBar` itself unchanged. Parses clean.
- **2026-10-19** — **Manager demo data removed; every manager screen now shows only the real team.**
  - `seedData.js`: `SEED_ATTENDANCE`, `SEED_LEAVES`, `SEED_TASKS`, `SEED_REQUIREMENTS` emptied to `[]`
    (the four were only read by the Redux slices' initial state; `storageService` first-run seed now
    writes `[]` for those keys too). `SEED_COMPANY`, `SEED_SALARY_CONFIG`, `SEED_HR_TICKETS` kept
    (HR-owned demo, not manager).
  - `ManagerDashboardScreen`: KPIs derive from AsyncStorage users filtered by
    `u.managerId === currentUser.id` — `{presentCount}/{myTeam.length}` from today's `logs`,
    `{teamTasks.length} ({conflictingTasks.length} Conflict)` from `assignedToIds`; conflicting tasks
    + pending leaves + recent team tasks all team-scoped. Telemetry image card, fake conflict-details
    fallback and hardcoded "Recent Team Milestones" replaced by dynamic "Recent Team Tasks" with an
    empty state. Unused `Image`/`IMAGES` imports dropped.
  - `TeamAttendanceScreen`: rewritten — sections built from the manager's real `teamIds` and today's
    logs (`checkInTime`, geofence `distanceMeters`), real present/on-leave/absent counts, 3-state
    status pill (PRESENT/ABSENT/ON_LEAVE), `ListEmptyComponent`, and a date stepper that shifts a
    real `selectedDate` (defaults to device today, header formatted from it) instead of hardcoded dates.
  - `TeamLeaveRequestsScreen`: tab counts + list filtered to `teamLeaves` (`teamIds` from `managerId`);
    overlap pill reads stored `leave.teamOverlapStatus`; empty state distinguishes "no team members"
    from "no requests yet".
  - `TaskManagementScreen` / `TaskDetailScreen`: engineer pickers = real `managerId` team; demo
    deadlines (`2026-10-22` / `2026-10-25`) → device today / today+7; `editAssignedIds` default `[]`
    (was `['EMP-089']`); unassigned footer → `"Unassigned"`; create-task guards for no-team and
    no-assignee; unused `requirements` selector + dead `requirementId` state removed.
  - `RequirementCoordinationScreen`: `CLIENT_ORGANIZATIONS` constant deleted → required
    "Client Organization" input (validated); `selectedReqId`/`broadcastTargetReqId` default `null`
    and the selector/milestones/private-task-links/broadcast card render only when a requirement
    exists (empty-state otherwise); org chips → real `activeReq.privateLinkedTasks`; publish author =
    `` `${currentUser.name} (Engineering Manager)` ``; new-requirement deadline = device today.
  - `ManagerProfileScreen`: "Managerial Pulse" card + `pulse*`/`cardTitle`/`cardSub`/`onlineDot` styles
    deleted; phone / shift-hours / handle fallbacks (`+92 300 6543210`, `09:00 - 18:00 PKT`,
    `@bilal.eng`) → `—`.
  - `tasksSlice`: `createTask` fallbacks `'EMP-089'` / `'Ali Raza'` → `''` / `'Unassigned'`.
  - Persona leftovers outside the manager path cleaned: `"Reporting to Bilal Ahmed"` in
    `EmployeeDashboardScreen` + `MyTasksScreen`, `MyLeaveRequestsScreen` "forwarded to … for review",
    `client/MyRequirementsScreen` + `ClientDashboardScreen` broadcast author, and
    `EmployeeProfileScreen` reporting-manager value now reads `currentUser.reportsTo || '—'`.
  - Unchanged (out of scope): HR demo (`SEED_HR_TICKETS`, `SalaryEstimatesScreen`/`SalaryConfigScreen`
    `EMP-089`), client persona (`Zafar Corp` strings), and `DatePickerModal`'s fixed Oct 18, 2026 "today".
  - Verified: all 64 src files parse clean (eslint not installed in project).
- **2026-10-19** — **Removed useless status badges from the Admin dashboard.**
  - `AdminDashboardScreen`: HeaderBar no longer shows the green `"SYSTEM OK"` status pill;
    the org card's `"Active Org"` pill (dot + label) and the `"{radius}m Geofence Active"` row
    were removed, along with the now-unused `activeOrgPill`/`greenPulseDot`/`activeOrgText` styles.
  - `HeaderBar`: added a `showStatus` prop (default `true`) so the `React.createElement` status
    pill can be hidden on a given screen; all other screens keep their status pills unchanged.
  - Verified zero remaining refs; all 64 src files parse clean.
- **2026-10-19** — **Real gallery DP picker; deleted `AvatarPickerModal`; removed the duplicate
  "Change DP" text button on all profile screens.**
  - Added dependency **`react-native-image-picker`** (native module — needs a rebuild).
  - New `src/utils/imagePicker.js` → `pickProfilePictureFromGallery(onPicked)` wraps
    `launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 })` (single photo, no video,
    no crop); stores `assets[0].uri` as `avatarKey`/`avatarCustomUri` (file URI); `<Image>`
    scales it to fit the circular DP via default `cover`.
  - **Deleted** `components/common/AvatarPickerModal.js` (simulated gallery + presets + URL).
  - All 5 profile screens (`Admin`/`HR`/`Manager`/`Employee`/`client`) + `EmployeeFormScreen`:
    modal state/JSX/import removed → gallery handler; **the duplicate text "Change DP" button was
    removed**, keeping only the camera badge icon overlaying the DP (Employee form keeps its single
    "Change Employee DP" button, now opening the gallery).
  - `assets/images/index.js`: `getAvatarSource` now also recognises `content://` URIs.
  - Verified zero `AvatarPickerModal`/modal-state refs; all 64 src files parse clean.
- **2026-10-19** — **Removed admin-drawer "Reset AsyncStorage Seed Data" + "React Navigation
  Drawer v6" badge, and the "Quick Role Presets" row from Add/Edit Employee.**
  - `AdminDrawerNavigator`: `handleResetData()` + its menu item + the `menuDivider` removed;
    `storageService` import dropped; `drawerBadge`/`drawerBadgeText` header badge + styles removed.
    (`resetToSeedData()` stays in `storageService` — still used by first-run seeding.)
  - `EmployeeFormScreen`: "Quick Role Presets" chips row removed (with its `setAvatarKey` preset
    behavior) + the 5 preset styles; import trimmed to `getAvatarSource` only.
  - `assets/images/index.js`: `AVATAR_DP_PRESETS` export deleted (existed only for that row).
  - Verified zero remaining references; all 64 src files parse clean.
- **2026-10-19** — **Removed "Company Announcements" and "In-App Notifications" features entirely**
  (not implementing them; `fetch`/REST is not in the syllabus concepts list).
  - `AdminDrawerNavigator`: both menu items, their stack registrations, imports, and the
    unused `menuItemRow`/`unreadCountBadge`/`unreadCountText` styles removed.
  - **Deleted files:** `screens/admin/AnnouncementsFeedScreen.js`,
    `screens/admin/NotificationsScreen.js`, `store/slices/announcementsSlice.js`,
    `store/slices/notificationsSlice.js`, and `services/networkService.js`
    (the `fetch` demo service was only consumed by the announcements screen).
  - `store/index.js`: 9 → **7 slices** (announcements/notifications reducers removed).
  - `seedData.js`: `SEED_ANNOUNCEMENTS`/`SEED_NOTIFICATIONS` deleted;
    `storageService`: `@wms_announcements`/`@wms_notifications` keys + seed lines removed
    (12 `@wms_*` keys now).
  - Screens: 36 → **34**. Verified zero remaining references; touched files parse clean.
- **2026-10-19** — **Simplified AuthContext: merged `updateCurrentUserDP` + `updateAdminProfile`
  into a single `updateCurrentUser(fields)`.** Context now exposes exactly: `currentUser`,
  `isSplashLoading`, `login`, `updateCurrentUser`, `logout`.
  - `updateCurrentUser(fields)` merges any fields into the session user and mirrors them to
    `@wms_users` (returns `{ success, user }` / `{ success, error }`).
  - Updated all 6 call sites: `AdminProfileScreen` (profile fields + avatar), `HRProfileScreen`,
    `EmployeeProfileScreen`, `ManagerProfileScreen`, client `ProfileSettingsScreen` (avatar).
  - The ADMIN-only role gate was dropped — profile screens only expose their own controls.
- **2026-10-19** — **Company profile now survives app reload.**
  - Root cause: the `company` Redux slice is in-memory only (resets to `SEED_COMPANY` on reload)
    and nothing ever loaded the stored `@wms_company` value back into it, nor persisted saves.
  - Fix: `AuthContext` init now loads `STORAGE_KEYS.COMPANY` from AsyncStorage and dispatches
    `updateCompanyProfile` to hydrate the slice on boot; `CompanyProfileScreen.handleSave` now also
    writes the merged profile to `STORAGE_KEYS.COMPANY` alongside the Redux dispatch.
  - Dashboard org card (reads `state.company.name`) reflects the saved name after reload.
- **2026-10-19** — **Fixed admin-created users still "vanishing" after reload (root cause).**
  - Root cause: the demo-user purge in `storageService.initializeSeedDataIfNeeded()` ran on
    **every launch** and deleted any stored user without a truthy `companyId`. Employees created
    by a Company Admin who himself had **no** `companyId` (accounts created before company-scoping
    shipped, e.g. an older test admin) were saved without a `companyId`, so the next launch purged
    them — the observed "vanish on reload".
  - Fix 1: the purge is now a **one-time migration** guarded by new `STORAGE_KEYS.DEMO_USERS_CLEANED`
    (`@wms_demo_users_cleaned`) — it can never delete real users on later launches.
  - Fix 2: `AuthContext.login()` **backfills a `companyId`** onto any `ADMIN` missing one (and
    persists it), so every user such an Admin later provisions is correctly company-scoped and
    survives reloads.
- **2026-10-19** — **Users removed from Redux entirely. AsyncStorage `@wms_users` is the single
  source of truth** (moved user persistence out of the non-rehydrated Redux store).
  - `usersSlice.js` **deleted**; `users` reducer removed from `store/index.js` (9 slices remain).
  - `EmployeeDirectoryScreen`: loads scoped users from AsyncStorage into local state (mount +
    `navigation.addListener('focus')` reload); **active-toggle now persists to AsyncStorage**
    (was Redux-only); pull-to-refresh actually reloads.
  - `EmployeeFormScreen`: loads users from AsyncStorage on mount; waits (`isLoaded` gate) before
    rendering; edit fields prefilled after load; save writes AsyncStorage only (dispatches removed).
  - Manager/HR demo-portal screens (`TeamAttendance`, `TaskManagement`, `TaskDetail`,
    `SalaryEstimates`, `SalaryConfig`): same AsyncStorage `useState`/`useEffect` load replacing the
    `state.users` selector.
  - `client/ProfileSettingsScreen` (class): dropped `connect`/`updateOwnDP`; reads `currentUser`
    from AuthContext via `static contextType`; avatar updates via `updateCurrentUser`.
  - Only the logged-in user's identity lives outside storage: `AuthContext.currentUser` (session).
- **2026-10-19** — **Department logic removed entirely. Users are typed by ROLE only**
  (EMPLOYEE / MANAGER / HR / ADMIN / CLIENT).
  - `EmployeeFormScreen`: department chips/picker, `selectedDeptId` state and
    `departmentId`/`department` payload fields removed; role picker + manager hierarchy kept.
  - `EmployeeDirectoryScreen`: SectionList now **grouped by role** (was by department);
    department removed from search terms; `departments` selector dropped.
  - `AdminDashboardScreen`: Departments KPI card + Department Management shortcut removed;
    snapshot is now Total/Active/Deactivated.
  - `DepartmentManagementScreen.js` **deleted**; import + stack registration removed from
    `AdminDrawerNavigator`.
  - `usersSlice`: `departments` state, dept memberCount logic and
    `addDepartment/updateDepartment/archiveDepartment` reducers **removed** (nothing imported them).
  - `seedData.js`: `SEED_DEPARTMENTS` **deleted**; `storageService`: `@wms_departments` key +
    seed line removed.
  - `CompanyAdminsScreen`: created admins no longer get a `department` field.
  - Compatibility: `AttendanceActionScreen` no longer sends a department on check-in;
    `attendanceSlice` 'Engineering' fallbacks → `''`; HR Salary screens
    (Estimates/Config) guard the "• department" suffix so it disappears when absent.
  - Unchanged: demo attendance/leave/ticket seed datasets still carry old `department` label
    strings (display-only, no logic).
- **2026-10-19** — **Demo/seed users removed entirely.**
  - `seedData.js`: `SEED_USERS` deleted (Usman/Sana/Bilal/Ali/Hamza/Farhan/Tariq/Zainab/Sara/
    Zubair/Zafar + client). `SEED_DEPARTMENTS` kept (needed by Employee Form dropdowns).
  - `storageService.js`: `resetToSeedData` now seeds `USERS` as `[]`; `initializeSeedDataIfNeeded`
    gained a launch-time purge that drops any stored user **without a `companyId`** (clears old
    installs; every real user has one).
  - `usersSlice.js`: Redux `users` initial/reset state → `[]`.
  - `AuthContext.js`: login/profile lookups fall back to `[]`; comments updated. Login now only
    accepts: hardcoded Super Admin, Company Admins created by it, and users those admins created.
  - Removed `SEED_USERS` imports/fallbacks in AdminDashboard, EmployeeForm, CompanyAdmins,
    SuperAdminDashboard screens.
  - Neutralized demo-user string leftovers: login/form email placeholders, profile-screen
    email/name/phone/location fallbacks (Admin/Employee/Manager/HR profiles), drawer email
    fallback, ticket/leave/attendance payload fallbacks, TaskDetail "Assigned:" fallback.
  - Unchanged (out of scope): other Redux demo datasets (attendance, tasks, leaves, tickets,
    announcements) still seed for demo-role screens; department heads still show old seed names.
- **2026-10-19** — **Company-scoped users: a Super Admin-created Company Admin no longer sees demo/seed users.**
  - New `companyId` scope key on user objects. `CompanyAdminsScreen` generates `companyId: 'CO-###'`
    alongside `id: 'ADM-###'` when creating a Company Admin.
  - `AdminDashboardScreen`: Workforce Snapshot filters AsyncStorage users by
    `u.companyId === currentUser.companyId` when the admin has a companyId (focus-reload kept).
  - `EmployeeDirectoryScreen`: filters Redux users by the same rule.
  - `EmployeeFormScreen`: manager options scoped the same way; default manager is now the first
    manager of the company (demo admin still defaults to Bilal MGR-022; new admin gets `''` until
    they create a manager); NEW users get `companyId` in the payload — edits never touch `companyId`
    (avoids wiping it via merge-spread).
  - Seed users carry no companyId → demo admin (Usman, no companyId) still sees everyone
    (behavior unchanged). New company admin starts with an empty directory; counts begin at their
    own account. Known pre-existing limitation (unchanged): directory is Redux-based, so users
    added in a previous session only show on the AsyncStorage-backed dashboard after restart.
- **2026-10-19** — **Workforce Snapshot now counts real AsyncStorage data instead of the Redux demo seed.**
  - `AdminDashboardScreen`: users loaded from `storageService.getItem(STORAGE_KEYS.USERS)` into
    local `useState`, refreshed on mount AND on every screen focus via `navigation.addListener('focus', ...)`
    (so counts update right after returning from Employee Form / Directory). Departments KPI still
    from Redux (department CRUD is Redux-based, in-session). Nothing else changed.
- **2026-10-19** — **Demo company placeholders removed from the Company Admin experience; "Recent
  Administrative Activity" removed from Admin dashboard.**
  - `seedData.js` `SEED_COMPANY`: name/enterpriseId/mainCampus/timezone now start empty; unused
    `telemetryStatus` removed. Numeric geofence/payroll defaults kept (functional).
  - `AdminDashboardScreen`: org card renders only when `company.name` is set (enterprise ID and
    campus lines conditional); otherwise a "Set Up Your Company Profile" prompt card navigates to
    Company Profile; "Mon-Fri Shift" → derived `Shift Days: {workingDays.join('-')}`; fake
    "telemetry synced 2m ago" footer → honest geofence center readout; Recent Administrative
    Activity section + styles deleted.
  - `CompanyProfileScreen`: "Acme Tech Solutions" placeholder → "e.g. Your Company Name"; map pin
    "Acme Tech HQ" → "Company HQ"; campus presets renamed to plain city names (Lahore/Islamabad/Karachi).
  - `LoginScreen` + splash in `AppNavigator`: brand "Acme Tech Solutions" → "Workforce Management
    System" / "Multi-Company Workforce Administration Platform"; "Enterprise ID: WMS-PK-982" pill →
    "Secure Enterprise Session".
  - Note: demo strings in employee/manager/client demo-role screens (e.g. "Lahore Campus",
    "AcmeCorp-Internal" bssid) were intentionally left untouched (out of scope).
- **2026-10-19** — **Super Admin system implemented; public self sign-up removed.**
  - Deleted `screens/auth/RegisterScreen.js`; removed it from AuthStack and removed `register()` from AuthContext.
  - LoginScreen's "Create Admin / User Account" card replaced with an info card (accounts are issued; contact superadmin@wms.com).
  - New `utils/superAdminConfig.js` (hardcoded super admin creds/user); `login()` now checks it first.
  - New role `SUPER_ADMIN` + theme `#0F172A` in `utils/permissions.js` (+ `canManageCompanyAdmins`).
  - New `navigation/SuperAdminNavigator.js` (tabs: Dashboard, Company Admins; stack: SuperAdminProfile) wired into AppNavigator before the ADMIN branch.
  - New screens: `screens/superAdmin/SuperAdminDashboardScreen.js`, `CompanyAdminsScreen.js` (add/remove Company Admins in AsyncStorage USERS with role ADMIN + companyName), `SuperAdminProfileScreen.js` (read-only, dark mode, logout).
  - HeaderBar avatar press now routes SUPER_ADMIN → SuperAdminProfile.
  - Concepts kept within `concepts to be used.txt`; all touched files Babel-parse clean (eslint not installed in project).
- **2026-10-19** — Initialized `opencodeContext.md` from full codebase exploration on branch `Umar`
  (HEAD `a0d5701` "Some bugs fixed"; tree clean). Context reflects post-merge state of Samer's work
  ("App Uploaded", "feat(code): pushed the code that samer made") as currently checked out.

- **2026-11-13** - **Converted all TouchableOpacity/Pressable button patterns to reusable components.
  - Added AppButton, IconButton, ChipButton, CardButton, and TextButton under src/components/common/.
  - Converted shared components (AppInput, HeaderBar, DatePickerModal) and all portal screens (auth, admin, employee, HR, manager, client, super-admin) plus AdminDrawerNavigator.
  - Removed all raw TouchableOpacity/Pressable usage and obsolete button styles.
  - Verified syntax with @babel/parser walker: **TOTAL FILES 75, FAILURES 0**.

- **2026-11-15** - **Manager task management migrated from AsyncStorage to MySQL; frontend API client
  renamed `taskService.js` -> `taskApi.js`.**
  - Added `workspaceManagement_backend` (Node/Express + mysql2) with task and user-sync routes.
  - `tasks` now has real `priority`, `is_milestone_synced` and `created_at` columns; new `task_logs`
    table stores the manager/employee timeline instead of JSON inside `tasks.description`.
  - `services/taskApi.js` keeps the same async function names (`loadTasks`, `createTask`, `editTask`,
    `updateTaskStatus`, `toggleMilestoneSync`, `addTaskLog`) but calls the REST API; `@wms_tasks` is
    no longer used. Manager task screens and the two employee task consumers were updated.
  - Non-task modules (requirements, attendance, leaves, tickets, salary) remain AsyncStorage-backed.
