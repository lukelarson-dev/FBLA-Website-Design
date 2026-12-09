# FBLA regional demo runbook

Use this as a practical rehearsal guide and adjust the pacing to the slot your adviser or event staff confirms.

## Before the event

- Open the deployed site once on the presentation laptop and check that it loads over the venue connection.
- Keep the live site open in a fresh browser profile so old sample requests or role choices do not distract from the walkthrough.
- Bring the charger and a local copy of this project. If venue Wi-Fi is unreliable, start the local version with Node.js 20 or later using `npm start`, then open `http://127.0.0.1:3000`.
- Keep one backup screenshot of the Overview and Rooms pages in the presentation folder.
- Do not enter real student names, contact details, or school scheduling information. The groups, stock, requests, rooms, and holds shown are examples.

## Suggested seven-minute walkthrough

1. **Need and approach (45 sec):** Student groups often need shared equipment and a clear way to request meeting space. Kitline puts the catalog, requests, and room calendar in one place.
2. **Overview (45 sec):** Point out the summary, requests awaiting review, recent handoffs, and the clear links into the main tasks.
3. **Find equipment (60 sec):** Open Inventory, search for an item, filter by category, and explain how the availability count supports planning.
4. **Submit a request (60 sec):** Create a short sample equipment request. Explain that this public demo stores it only in the current browser.
5. **Review and handoff (90 sec):** Switch to the coordinator preview, approve the sample request, record checkout, then return it. Show how the request status and available quantity change.
6. **Find a room (75 sec):** Open Rooms, move between months, inspect sample holds, and send a sample room request. Call out that the calendar is not connected to school reservations.
7. **Build and next step (45 sec):** Briefly describe the Node API and local JSON storage, then explain what would need school approval before any real launch: official room and inventory records, school sign-in, a shared database, and district privacy and IT review.

If the live walkthrough runs short, prioritize one complete equipment request lifecycle and the room calendar. Avoid trying to click every page.

## Likely judge questions

**Is this an official Weber High service?**  
No. Kitline is an independent competition example inspired by publicly listed school groups. It is not run by Weber High School or Weber School District.

**Are these real items, rooms, or reservations?**  
No. Catalog stock, room names, room holds, groups, and activity are sample records. A room request does not reserve a real room.

**What happens to a request submitted on the public site?**  
It stays in that browser only. It is not sent to school staff, shared with other visitors, or persisted as a real reservation.

**How does the workflow work?**  
The browser reads the resource snapshot from a Node API. In the local demo, the server validates changes and saves them to a JSON file. Requests move through pending, approved, checked out, and returned states, with inventory counts updated along the way.

**Does the role selector provide real sign-in or permissions?**  
No. It is a visual preview for demonstrating member and coordinator tasks. It does not authenticate anyone or protect school data.

**What would be required for real school use?**  
School and district approval, verified inventory and room data, school-managed sign-in, shared storage, permission checks, privacy and security review, and a staff process for requests and room approvals.

## Quick reset

Use a fresh browser profile for a clean public-site demo. For a local demo, stop the server and remove `data/state.json` to recreate the starter records on next launch. Browser-only demo requests and the selected role are stored separately in local browser storage.

## Project references

- [Project guide](PROJECT-GUIDE.md) describes the feature and implementation tour.
- [Sources](SOURCES.md) lists school references, image attribution, and accessibility references.
- [Deployment notes](DEPLOYMENT.md) describes the public read-only setup and requirements before real school use.
