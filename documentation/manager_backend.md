# Manager backend

This guide covers the backend files and endpoints used by the manager portal.
Manager-specific files sit in the backend's shared folders with a `manager`
prefix. The database upgrade remains in the shared `src/schema` folder.

## Files & Folders

| Path | Job |
| --- | --- |
| `src/routes/managerRoutes.js` | Lists every URL under `/api/manager` |
| `src/controllers/managerController.js` | Reads request data, validates it, sends JSON |
| `src/services/managerService.js` | Re-exports manager-specific database services |
| `src/services/managerUserService.js` | User lookup queries |
| `src/services/managerRequirementService.js` | Requirements, milestones, and broadcasts SQL |
| `src/services/managerAttendanceService.js` | Daily team attendance aggregation SQL |
| `src/utils/managerHelpers.js` | Re-exports validation and row-mapping helpers |
| `src/utils/managerValidation.js` | Input validation helpers |
| `src/utils/managerMappers.js` | Converts SQL rows into API response objects |
| `src/schema/manager_upgrade.sql` | Adds attendance distance to older databases |

## Request flow

```
React Native screen
      |
      v
GET /api/manager/attendance?managerEmail=...
      |
      v
routes/managerRoutes.js -> controllers/managerController.js
                        -> services/managerService.js -> MySQL
                        -> utils/managerHelpers.js
```

## Endpoints

### Requirements

- `GET /api/manager/requirements?authorEmail=...`
- `POST /api/manager/requirements`
- `PATCH /api/manager/requirements/:id`
- `DELETE /api/manager/requirements/:id`
- `POST /api/manager/requirements/:id/milestones`
- `PATCH /api/manager/requirements/:id/milestones/:milestoneId`
- `DELETE /api/manager/requirements/:id/milestones/:milestoneId`
- `POST /api/manager/requirements/:id/broadcasts`

### Team attendance

- `GET /api/manager/attendance?managerEmail=...&date=YYYY-MM-DD`

## Frontend connections

| Manager screen | Frontend API client | Backend |
| --- | --- | --- |
| Dashboard | `api.js`, `taskApi.js`, `requirementApi.js`, `attendanceApi.js` | Company users, tasks, manager requirements, and team attendance APIs |
| Team Attendance | `api.js`, `attendanceApi.js` | Company users and `GET /api/manager/attendance` |
| Tasks and Task Detail | `taskApi.js` | `/api/tasks` routes |
| Requirement Coordination | `api.js`, `requirementApi.js` | Company users and `/api/manager/requirements` routes |
| Manager Profile | `AuthContext` → `api.js` | `PUT /api/auth/profile`; device preferences remain local |

Manager helper modules contain presentation, filtering, and local preference
logic; they do not make network requests themselves.

## Database upgrade

Run once on an existing database:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root workspace_management < src\schema\manager_upgrade.sql
```
