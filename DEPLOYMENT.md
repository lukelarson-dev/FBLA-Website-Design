# Hosting plan

## Current setup

- **GitHub:** Public source repository at <https://github.com/lukelarson-dev/FBLA-Website-Design>.
- **Railway:** A small Node service deploys from the repository main branch.
- **Public address:** <https://kitline-weber.up.railway.app/>.
- **Storage:** The hosted example runs read-only and uses fictional seed data from sample-data.json; it does not need a persistent volume.
- **Health check:** `GET /healthz` returns a no-store status response for host monitoring.

New commits on the connected branch trigger a Railway deployment. Set NODE_ENV=production so the server binds to the platform network and rejects changes. Railway assigns a port; the public domain must point to the port printed in the service logs.

## Public access and example data

Kitline has no account system or real access roles. The hosted catalog is read-only: visitors can browse sample inventory and workflow records. A demo role switch previews member and coordinator screens but is not authentication or access control. New sample resource and room requests are saved only in the visitor's browser storage and are not shared with staff or other visitors, reviewed, or actual school bookings. Club names are drawn from a public school page; stock, locations, requests, activity, and spaces are fictional. The homepage uses the official school's Centennial banner with permission noted for this example. This is an independent example, not an official Weber High School service. Do not add student contact details or private information.

The local resource workflow remains interactive for exploring sample records. Public sample requests stay in the current browser.

## Before any real school use

This deployment is not ready to manage real clubs, equipment, student accounts, or room reservations. Do not switch off read-only mode or enter real student information. A live workflow would need, at minimum:

1. Written approval from Weber High and Weber School District IT/privacy staff, including their review of the hosting vendor and any required data agreement.
2. A school-approved sign-in provider and server-side permissions that distinguish students, staff, and administrators. The current role selector is only a local visual preview.
3. A school-maintained source of truth for equipment counts, storage locations, room availability, and existing reservations. The sample JSON file is not a booking system and cannot prevent conflicts across users.
4. A shared database with backups, audit history, retention rules, and a recovery plan. The JSON store is intended only for local single-instance exploration.
5. A privacy/security review, including the exact fields collected, who can see them, and how long requests are retained. Avoid collecting student IDs, personal contact details, or other unnecessary student information.
6. A staff-owned operating process for approvals, cancellations, room access, and equipment pickup/returns.

Until those pieces are supplied and approved, keep the hosted site read-only and clearly identified as a sample. A generated Railway address and working form are not authorization to operate a school service.

## Costs and account access

No custom domain, paid plan, or purchase was added for this setup. Railway availability and included usage depend on the account plan and can change. Check the Railway dashboard for current usage and plan terms; do not upgrade or add a payment method without the account owner reviewing and approving it.

## References

- Railway [quick start](https://docs.railway.com/quick-start) for GitHub-based deployment.
- Railway [public networking](https://docs.railway.com/networking/public-networking) and [domain guide](https://docs.railway.com/networking/domains/working-with-domains) for generated and custom domains.

