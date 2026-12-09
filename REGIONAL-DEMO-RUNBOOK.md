# FBLA regional demo runbook

Use this as a practical rehearsal guide and adjust the pacing to the slot your adviser or event staff confirms.

## Before the event

- Open the deployed site once on the presentation laptop and check that it loads over the venue connection.
- Keep the live site open in a fresh browser profile so old sample requests or role choices do not distract from the walkthrough.
- Bring the charger and a local copy of this project. If venue Wi-Fi is unreliable, start the local version with Node.js 20 or later using `npm start`, then open `http://127.0.0.1:3000`.
- Keep one backup screenshot of the Overview and Rooms pages in the presentation folder.
- Do not enter real student names, contact details, or school scheduling information. The groups, stock, requests, rooms, and holds shown are examples.

## Suggested seven-minute walkthrough

1. **Need and approach (30 sec):** Student groups need shared gear and meeting space. Kitline connects finding resources, requesting them, handoffs, and planning.
2. **Overview and catalog (60 sec):** Show the summary, search the 12-item sample catalog, filter by category, and compare current stock with committed units.
3. **Insights (75 sec):** Change the request period, compare category demand and inventory usage, check upcoming room hours, then download the CSV. Explain how a coordinator could use the report to plan a shared purchase or schedule.
4. **Request and handoff (100 sec):** Submit a sample request, switch to coordinator preview, approve it, record checkout, then return it. Show how the request status and stock figures move together.
5. **Room planning (65 sec):** Browse the expanded calendar, check a room's size and amenities, and submit a sample request. Explain that a real booking would require school approval.
6. **Engineering choices (55 sec):** Describe the Node API, validation, request state transitions, and local JSON storage. Point to the accessibility, source, and deployment notes.
7. **Limits and next step (35 sec):** Be direct that the records are fictional and the role picker is not authentication. A real rollout would need school-managed sign-in, verified records, shared storage, district review, and a staff process.

If the live walkthrough runs short, prioritize Insights, one complete equipment request lifecycle, and the room calendar. Avoid trying to click every page.

## Likely judge questions

**Is this an official Weber High service?**  
No. Kitline is an independent competition example inspired by publicly listed school groups. It is not run by Weber High School or Weber School District.

**Are these real items, rooms, or reservations?**  
No. Catalog stock, room names, room holds, groups, and activity are sample records. A room request does not reserve a real room.

**What happens to a request submitted on the public site?**  
It stays in that browser only. It is not sent to school staff, shared with other visitors, or persisted as a real reservation.

**How does the workflow work?**  
The browser reads the resource snapshot from a Node API. In the local demo, the server validates changes and saves them to a JSON file. Requests move through pending, approved, checked out, and returned states, with inventory counts updated along the way.

**Where do the Insights figures come from?**  
They are calculated from the sample requests, inventory, and room holds in the project. The period control filters the sample request history, and the CSV includes inventory and upcoming room use. These are demo figures, not school records.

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
