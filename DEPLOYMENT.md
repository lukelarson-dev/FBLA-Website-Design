# Hosting plan

## Current setup

- **GitHub:** Public source repository at <https://github.com/lukelarson-dev/FBLA-Website-Design>.
- **Railway:** A small Node service deploys from the repository main branch.
- **Public address:** <https://kitline-weber.up.railway.app/>.
- **Storage:** The hosted example runs read-only and uses fictional seed data from sample-data.json; it does not need a persistent volume.

New commits on the connected branch trigger a Railway deployment. Set NODE_ENV=production so the server binds to the platform network and rejects changes. Railway assigns a port; the public domain must point to the port printed in the service logs.

## Public access and example data

Kitline has no account system or real access roles. The hosted catalog is read-only: visitors can browse sample inventory and workflow records. A demo role switch previews member and coordinator screens but is not authentication or access control. The room calendar uses fictional spaces and holds; a room request is saved only in the visitor's browser storage and is not shared with staff or other visitors, reviewed, or an actual school booking. Club names are drawn from a public school page; stock, locations, requests, and activity are fictional. This is an independent example, not an official Weber High School service. Do not add student contact details or private information.

The local resource workflow remains interactive for exploring sample records. Room requests are browser-local both locally and on the hosted example.

## Costs and account access

No custom domain, paid plan, or purchase was added for this setup. Railway availability and included usage depend on the account plan and can change. Check the Railway dashboard for current usage and plan terms; do not upgrade or add a payment method without the account owner reviewing and approving it.

## References

- Railway [quick start](https://docs.railway.com/quick-start) for GitHub-based deployment.
- Railway [public networking](https://docs.railway.com/networking/public-networking) and [domain guide](https://docs.railway.com/networking/domains/working-with-domains) for generated and custom domains.
