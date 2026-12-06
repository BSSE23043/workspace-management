# Manager backend

This folder contains everything the manager portal needs from `/api/manager`.

## Files & Folders

| Path | Job |
| --- | --- |
| `managerRoutes.js` | Lists every URL under `/api/manager` |
| `managerController.js` | Reads request data, validates it, sends JSON |
| `managerService.js` | Re-exports all domain services from `services/` |
| `services/userService.js` | User lookup queries |
| `services/requirementService.js` | Requirements, milestones, and broadcasts SQL |
| `services/leaveService.js` | Read-only team leaves SQL (used for attendance status) |
| `services/attendanceService.js` | Daily team attendance aggregation SQL |
| `helpers/` | Shared validation (`validation.js`), date/timestamp (`dates.js`), and row mappers (`mappers.js`) |
| `manager_upgrade.sql` | One-time database upgrade for leave review columns + attendance distance |

## Request flow

```
React Native screen
      |
      v
GET /api/manager/attendance?managerEmail=...
      |
      v
managerRoutes.js -> managerController.js -> services/* (via managerService.js) -> MySQL
                                                  |
                                              helpers/*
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

### Team leaves (read-only)

- `GET /api/manager/leaves?managerEmail=...`

### Team attendance

- `GET /api/manager/attendance?managerEmail=...&date=YYYY-MM-DD`

## Database upgrade

Run once on an existing database:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root workspace_management < src\manager\manager_upgrade.sql
```
