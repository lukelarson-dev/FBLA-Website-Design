# Project guide

## What Kitline does

This independent example presents a shared resource desk for Weber High School clubs and groups. The organization names come from its public student organizations page; all catalog stock, people, requests, and activity are fictional.

## Feature tour

1. **Overview** summarizes inventory, requests waiting for review, equipment checked out, and participating groups.
2. **Inventory** lets a coordinator search, filter, and add shared resources.
3. **Requests** shows the request queue and the next valid action for each item.
4. **Spaces** shows fictional meeting spaces and a month calendar with sample holds. Visitors can submit a room request and see it on their own calendar.
5. **Activity** records decisions and handoffs in time order.
6. **Demo access** switches between member and coordinator previews; coordinators can approve or decline sample room requests stored in that browser.

To see a complete workflow, add a request, approve it, check it out, then record its return. The counts should move with each step.

## Implementation tour

- The browser reads a snapshot from `GET /api/snapshot`.
- Forms send JSON to the Node server, which checks required fields and allowed quantities.
- Requests have a small state machine: `pending → approved → checked_out → returned`. Declines are also recorded.
- Approving reserves stock. Checking out transfers units from reserved to checked out. Returning puts units back in available stock.
- State is written to a JSON file on the local machine; Railway can mount persistent storage for the deployed version.
- The Railway resource catalog stays read-only. Room requests are saved in browser storage on that visitor's device, so they are private to that browser and are not actual school bookings.
- Demo roles are only a visual workflow preview. They are not sign-in or access controls, and no school password is collected.

## Design notes

The interface uses Weber High-inspired red and black accents, clear status colors, original CSS-based artwork, responsive layouts, semantic headings, labeled fields, a skip link, visible keyboard focus, and a native modal dialog. The accessibility references are listed in [SOURCES.md](SOURCES.md). The interface has not had an independent accessibility audit.
