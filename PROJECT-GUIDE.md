# Project guide

## What Kitline does

This independent example presents a shared resource desk for Weber High School clubs and groups. The organization names come from its public student organizations page; all catalog stock, people, requests, and activity are fictional.

## Feature tour

1. **Overview** summarizes inventory, requests waiting for review, equipment checked out, and participating groups.
2. **Inventory** lets visitors search and filter the shared gear catalog.
3. **Room calendar** shows fictional meeting spaces and a month view with sample holds. Visitors can send a room request and see it on their own calendar.
4. **Requests** lets a visitor save an equipment request, then switch to staff preview to approve, check out, return, or decline it.
5. **Activity** records the sample decisions and handoffs in time order.
6. **Demo access** switches between member and coordinator previews; the role is stored only in that browser.
7. **Insights** compares sample request demand by category, inventory units in use, and room holds coming up in the next month. Download a CSV to see the underlying report rows.

To see a complete workflow, add a request, approve it, check it out, then record its return. The counts should move with each step.

For a paced judge walkthrough, setup checklist, and likely Q&A, see [REGIONAL-DEMO-RUNBOOK.md](REGIONAL-DEMO-RUNBOOK.md).

## Implementation tour

- The browser reads a snapshot from `GET /api/snapshot`.
- In the local interactive version, forms send JSON to the Node server, which checks required fields and allowed quantities. On the public example, sample resource and room requests are saved in that browser only.
- Requests have a small state machine: `pending → approved → checked_out → returned`. Declines are also recorded.
- Approving reserves stock. Checking out transfers units from reserved to checked out. Returning puts units back in available stock.
- State is written to a JSON file on the local machine; Railway can mount persistent storage for the deployed version.
- The Railway inventory and sample records stay read-only. Newly created resource and room requests use browser storage on that visitor's device, so they are private to that browser and are not actual school bookings.
- Demo roles are only a visual workflow preview. They are not sign-in or access controls, and no school password is collected.

## Design notes

The interface uses Weber High-inspired red and black accents, the school's Centennial banner, responsive layouts, semantic headings, labeled fields, a skip link, visible keyboard focus, and native modal dialogs. The accessibility references are listed in [SOURCES.md](SOURCES.md). The interface has not had an independent accessibility audit.
