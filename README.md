# Kitline — Weber High resource desk

Kitline is a campus resource desk example inspired by Weber High School. It gives Warrior clubs and groups a sample resource catalog, request queue, checkout flow, room calendar, and activity history.

This is an independent example project, not an official Weber High School service. Public Weber High organization names inform the sample group list; every resource, request, and activity record is fictional.

## Run locally

Requires Node.js 20 or later. No package installation or internet connection is needed.

```powershell
npm start
```

Open `http://127.0.0.1:3000`. The first launch creates `data/state.json`; changes are saved there. To restore the starting records, stop the server, remove that file, then start the server again.

Run the automated checks with:

```powershell
npm test
```

For a judge-ready walkthrough and regional setup checklist, see [REGIONAL-DEMO-RUNBOOK.md](REGIONAL-DEMO-RUNBOOK.md).

## Main features

- Search the catalog and filter it by category.
- Add resources with quantities and storage locations.
- Submit requests for an event, including the group, requested quantity, and date.
- Approve or decline requests, then track checkouts and returns.
- Keep inventory counts in step with reservations and equipment in use.
- Review a recent activity history.
- Compare sample request demand by category, see inventory commitments and upcoming room use, then download a combined CSV report.
- Browse fictional meeting spaces and a sample monthly calendar.
- Send sample requests for shared gear and rooms, review them as a sample coordinator, and track approval, checkout, and return in one browser.
- Check for room-time overlaps and browse a calendar; requests stay in that browser only.
- Switch between club-member and staff-coordinator demo roles. No school credentials are requested.
- Use the responsive layout and keyboard-accessible controls on desktop and mobile.

## Project structure

| File | Purpose |
| --- | --- |
| `server.js` | Node HTTP server, JSON API, validation, and local storage |
| `public/index.html` | Page structure and labeled forms |
| `public/styles.css` | Original responsive interface styles |
| `public/app.js` | Page rendering and API interactions |
| sample-data.json | Fictional example groups, inventory, room descriptions, holds, and activity |
| `data/state.json` | Local JSON data store, generated on first launch |
| `test/server.test.js` | API lifecycle, validation, static files, and read-only checks |
| `PROJECT-GUIDE.md` | Feature tour and walkthrough |
| `DEPLOYMENT.md` | Hosting setup and operating notes |

The interface is original and uses no website template or remote fonts. Its homepage uses one credited Weber High Centennial banner. See [SOURCES.md](SOURCES.md) for attributions and accessibility references.

## API overview

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/snapshot` | Read inventory, requests, activity, groups, and summary counts |
| `POST` | `/api/requests` | Create a validated request |
| `PATCH` | `/api/requests/:id` | Approve, decline, check out, or return a request |
| `POST` | `/api/resources` | Add a resource |
| `POST` | `/api/reset` | Restore the initial local records |

The request lifecycle is `pending → approved → checked_out → returned`. Each transition adjusts the available, reserved, and checked-out quantities. The server rejects invalid transitions and approvals that exceed current stock.

## Data and access

Locally, Kitline binds to `127.0.0.1` and stores data in the project folder. In production, it binds to the platform network, uses its mounted persistent volume, and runs in read-only mode. The public version is intended for browsing the example inventory and workflow.

This project is a small example, not a production resource system. Its demo-role switch is not authentication and provides no real access control. The public site's sample requests are saved in the current browser only; other visitors and school staff cannot see them. The site has no user accounts, sign-in, role-based permissions, or shared booking database. Do not enter real student information, and do not treat sample spaces or requests as school-authorized availability.
