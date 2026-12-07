# Kitline — Weber High resource desk

Kitline is a campus resource desk example inspired by Weber High School. It gives Warrior clubs and groups a shared catalog, request queue, checkout flow, and activity history.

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

## Main features

- Search the catalog and filter it by category.
- Add resources with quantities and storage locations.
- Submit requests for an event, including the group, requested quantity, and date.
- Approve or decline requests, then track checkouts and returns.
- Keep inventory counts in step with reservations and equipment in use.
- Review a recent activity history.
- Use the responsive layout and keyboard-accessible controls on desktop and mobile.

## Project structure

| File | Purpose |
| --- | --- |
| `server.js` | Node HTTP server, JSON API, validation, and local storage |
| `public/index.html` | Page structure and labeled forms |
| `public/styles.css` | Original responsive interface styles |
| `public/app.js` | Page rendering and API interactions |
| sample-data.json | Fictional example inventory and activity used to seed local data |
| `data/state.json` | Local JSON data store, generated on first launch |
| `test/server.test.js` | API lifecycle, validation, static files, and read-only checks |
| `PROJECT-GUIDE.md` | Feature tour and walkthrough |
| `DEPLOYMENT.md` | Hosting setup and operating notes |

The interface uses no website template, external images, or remote fonts. See [SOURCES.md](SOURCES.md) for accessibility references and attributions.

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

This project is a small single-process example, not a production resource system. It has no user accounts, sign-in, or role-based permissions. Keep real student names and private information out of it. The hosting guide explains these limits and the safer public setup.

