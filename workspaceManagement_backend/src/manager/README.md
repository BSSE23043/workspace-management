# Manager backend

This folder contains everything the manager portal needs from the API.

## Files

| File | Job |
| --- | --- |
| `managerRoutes.js` | Lists every URL under `/api/manager` |
| `managerController.js` | Reads request data, validates it, sends the response |
| `managerService.js` | Runs the MySQL queries |
| `managerHelpers.js` | Small shared functions (email/date cleanup, day count) |
| `manager_upgrade.sql` | One-time database upgrade for manager leave reviews + attendance distance |

## Request flow

```
React Native screen
      |
      v
GET /api/manager/leaves?managerEmail=...
      |
      v
managerRoutes.js  ->  managerController.js  ->  managerService.js  ->  MySQL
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

### Team leaves

- `GET /api/manager/leaves?managerEmail=...`
- `PATCH /api/manager/leaves/:id/approve`
- `PATCH /api/manager/leaves/:id/reject`

### Team attendance

- `GET /api/manager/attendance?managerEmail=...&date=YYYY-MM-DD`

## Database upgrade

Run once on an existing database:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root workspace_management < src\manager\manager_upgrade.sql
```
