# Project guide

## What Kitline does

This independent example presents a shared resource desk for Weber High School clubs and groups. The organization names come from its public student organizations page; all catalog stock, people, requests, and activity are fictional.

## Feature tour

1. **Overview** summarizes inventory, requests waiting for review, equipment checked out, and participating groups.
2. **Inventory** lets a coordinator search, filter, and add shared resources.
3. **Requests** shows the request queue and the next valid action for each item.
4. **Activity** records decisions and handoffs in time order.

To see a complete workflow, add a request, approve it, check it out, then record its return. The counts should move with each step.

## Implementation tour

- The browser reads a snapshot from `GET /api/snapshot`.
- Forms send JSON to the Node server, which checks required fields and allowed quantities.
- Requests have a small state machine: `pending → approved → checked_out → returned`. Declines are also recorded.
- Approving reserves stock. Checking out transfers units from reserved to checked out. Returning puts units back in available stock.
- State is written to a JSON file on the local machine; Railway can mount persistent storage for the deployed version.
- The Railway version is read-only because the app does not have accounts or roles.

## Design notes

The interface uses Weber High-inspired red and black accents, clear status colors, original CSS-based artwork, responsive layouts, semantic headings, labeled fields, a skip link, visible keyboard focus, and a native modal dialog. The accessibility references are listed in [SOURCES.md](SOURCES.md). The interface has not had an independent accessibility audit.

