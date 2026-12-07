# Hosting plan

## Recommended setup

- **GitHub:** private repository for the source code.
- **Railway:** deploy the Node app from that repository and give it a Railway-provided web address.
- **Storage:** attach one Railway volume at `/app/data` so the JSON file survives app restarts.
- **Public access:** use the generated `*.up.railway.app` address. No custom domain is needed for an example site.

Railway's dashboard can deploy directly from a GitHub repository. New commits on the connected branch trigger deployments. Its volume documentation recommends including `/app` in a mount path when an app writes to a relative `./data` folder. Kitline reads the configured volume mount path directly.

## Public access and data

Kitline has no account system or access roles. When Railway environment variables are present, the app automatically switches to read-only mode: visitors can browse the catalog, requests, and activity, but the server rejects changes. Keep the project sample data fictional. Do not add student contact details or other private information.

For a hands-on walkthrough, run Kitline locally with `npm start`; the local version remains interactive. The public version is a browseable project showcase.

## Connect and deploy

1. Create a **private** GitHub repository for the Kitline project.
2. Connect the repository to Railway and allow Railway to access only that repository.
3. Set the service start command to `npm start`; Railway supplies `PORT`. Set `NODE_ENV=production` so the server binds to the platform network and enables read-only mode.
4. Attach a volume to the service at `/app/data`.
5. Confirm the service starts and the health check `/api/snapshot` responds.
6. Generate a Railway domain. Review the live site before sharing the link.

No API keys or credentials belong in the repository. Do not paste account passwords or access tokens into chat. Use the account connection flow from the service itself.

## Cost notes

Railway currently lists a Free plan at $0 with a monthly usage credit and up to 0.5 GB of volume storage; services sleep when idle and wake when requested. The Hobby plan is currently listed at a $5 monthly minimum, with additional charges possible if usage exceeds included credits. Pricing can change. This project only needs the Free plan for a small, low-traffic example; do not upgrade or add a payment method unless an account owner has reviewed the current terms and approved it.

Railway-provided domains are available without buying a custom domain. A custom domain would need a domain purchase and DNS changes, so leave that for a separate decision.

## References

- Railway [quick start](https://docs.railway.com/quick-start) for GitHub-based deployment.
- Railway [volume guide](https://docs.railway.com/volumes) for persistent storage and mount paths.
- Railway [pricing](https://docs.railway.com/pricing) and [billing guide](https://docs.railway.com/pricing/understanding-your-bill) for current plan details.
- Railway [public networking](https://docs.railway.com/networking/public-networking) and [domain guide](https://docs.railway.com/networking/domains/working-with-domains) for generated and custom domains.

