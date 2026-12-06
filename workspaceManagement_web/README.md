# WMS Web Client

The browser version of the **Workspace Management System**. It is a React + Vite single-page app that copies the React Native app in `../workspaceManagement_frontend` screen for screen and talks to the same Express + MySQL backend (`../workspaceManagement_backend`).

It has the same six role portals as the mobile app: **Super Admin, Company Admin, HR, Manager, Employee and Client**. Each portal uses the mobile app's role colours.

## Requirements

- Node.js 20.19+ or 22.12+ (required by Vite 8)
- The WMS backend running on `http://localhost:5000` with its MySQL database (XAMPP). See the backend README.

## Getting started

```bash
cd workspaceManagement_web
npm install
cp .env.example .env      # optional: only needed to change the defaults
npm run dev               # http://localhost:5173
```

| Script            | What it does                              |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Vite dev server on port 5173              |
| `npm run build`   | Production build into `dist/`             |
| `npm run preview` | Serves the production build locally       |

### Environment variables (`.env`)

| Variable                   | Default                     | Purpose |
| -------------------------- | --------------------------- | ------- |
| `VITE_API_BASE_URL`        | `http://localhost:5000/api` | Backend base URL |
| `VITE_GOOGLE_MAPS_API_KEY` | *(empty)*                   | Google Maps JavaScript API key for the office location map and picker. Restrict it to HTTP referrers (e.g. `http://localhost:5173/*`). Without a key the app shows an OpenStreetMap preview and you type the coordinates by hand. |

## Demo accounts

These come from the backend seed (`demo_seed.sql`), company `CO-001`. The password for all of them is `123456`.

| Role          | Email               |
| ------------- | ------------------- |
| Company Admin | `admin@grt.com`     |
| HR            | `hr@grt.com`        |
| Manager       | `manager@grt.com`   |
| Employee      | `employee2@grt.com` |
| Client        | `client@grt.com`    |

The Super Admin account is set in `src/utils/superAdminConfig.js`.

## Portals and routes

After login, `/` sends each user to their own portal. `RequireRole` guards every portal, so opening another role's URL redirects you to your own home page.

| Portal | Routes | Mobile screens it mirrors |
| ------ | ------ | ------------------------- |
| Super Admin | `/super-admin`, `/admins`, `/profile` | SuperAdmin dashboard, company admins, profile |
| Company Admin | `/admin`, `/company`, `/employees`, `/employees/new`, `/employees/:email`, `/profile` | Dashboard, company profile with geofence map, employee directory and form, profile |
| HR | `/hr`, `/attendance`, `/payroll`, `/payroll/config`, `/tickets`, `/tickets/:ticketId`, `/profile` | HR dashboard, company attendance, salary estimates and policy, ticket queue and detail, profile |
| Manager | `/manager`, `/team`, `/leaves`, `/tasks`, `/tasks/:taskId`, `/requirements`, `/profile` | Dashboard, team attendance (CSV export), leave review, task board with two deadlines (internal and client), task detail, client requirements, profile |
| Employee | `/employee`, `/attendance`, `/salary`, `/requests?tab=leaves\|tickets\|tasks`, `/tickets/:ticketId`, `/profile` | Workspace, GPS attendance, salary estimate and payslip, work and requests hub, ticket detail, profile |
| Client | `/client`, `/milestones?req=<id>`, `/profile` | Client dashboard, requirements and milestones, profile |

The routes in each row are relative to that portal's base path. The full table is in `src/routes/AppRoutes.jsx`.

## Project structure

```
src/
  main.jsx, App.jsx        app bootstrap (router, theme, auth, toasts)
  config/api.js            backend base URL
  context/AuthContext.jsx  login, session saved in localStorage, profile photos
  theme/                   role palettes + light/dark ThemeContext (CSS variables)
  navigation/navConfig.js  sidebar items per role
  routes/                  route table + role guards
  components/
    ui/                    Button, Card, Input, Chip, Badge, Modal, Toast, Feedback…
    layout/AppShell.jsx    sidebar, top bar, <Page> header
    profile/               shared profile building blocks
    maps/                  geofence preview + Google Maps location picker
    common/                DateStepper, CSV download
  hooks/                   useCompanyUsers, useMyTeam
  pages/<role>/            one folder per portal
  services/                one API module per backend resource (fetch wrapper in http.js)
  services/local/          localStorage stores (see below)
  utils/                   dates, geofence (Haversine), salary formula, validation
  styles/                  global, components, layout and page styles
```

## Where the data lives

| Data | Source |
| ---- | ------ |
| Auth, companies, users | Backend (`/api/auth`, `/api/admin`, `/api/super-admin`) |
| Tasks, task logs, milestone sync | Backend (`/api/tasks`) |
| Employee attendance punches, leaves, HR tickets, salary policy (read) | Backend (`/api/attendance`, `/api/leaves`, `/api/tickets`, `/api/salary`) |
| Client requirements (client side, replies) | Backend (`/api/requirements`) |
| HR ticket queue, HR attendance overrides, leave review, salary policy edits, manager requirements/milestones/broadcasts | Browser `localStorage` (`@wms_*` keys), the same fallback the mobile app uses with AsyncStorage |
| Profile photos | Browser `localStorage` (`@wms_avatars`), because `users.avatar_key` is too short for an image |
| Session, theme | Browser `localStorage` |

### Known gaps (waiting on backend endpoints)

The web client is built only on endpoints that already exist. The features below still use the browser fallback, so the two sides don't share data yet:

- **Leave review:** employees submit leaves to the backend, but there is no shared approve/reject endpoint for managers or HR.
- **HR tickets:** employees create tickets and messages in the backend, but there is no endpoint to change a ticket's status (in progress / resolve / reopen).
- **Attendance:** there is no company-wide attendance list and no HR correction endpoint.
- **Salary policy:** `GET /api/salary` exists, but there is no endpoint to save a policy. Until one is saved, the employee salary page shows "Salary policy not configured".
- **Client requirements:** clients read and reply through the backend, but there is no endpoint to create requirements, edit milestones, change lifecycle state or publish broadcasts. The manager page works locally, so clients don't see it yet.
- **Tasks:** there is no task-delete endpoint.

When these endpoints are added, only the matching `services/*Api.js` module and its pages need to switch away from `services/local/*`.
