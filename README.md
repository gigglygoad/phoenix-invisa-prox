# Phoenix OS + Invisa Proxy (Replit)

This project preserves the Phoenix OS interface and adds a small Node.js backend.
It is a restricted demo proxy, not a general-purpose or anonymous proxy.

## Run on Replit
1. Create a new **Node.js** Replit project.
2. Upload the contents of this ZIP, keeping `server.js`, `package.json`,
   `README.md`, and the `public/` folder at the project root.
3. Set the Run command to `npm start` if Replit does not detect it automatically.
4. Run the project. Open the Replit web preview or deployed URL.
5. The Phoenix OS page is served from `/`; the browser checks `/health`.

## Approved sites
The initial allowlist is:
- wikipedia.org (including subdomains)
- play2048.co (including subdomains)
- aether.com (including subdomains)

To approve another site, add its base hostname to `ALLOWED_HOSTS` in
`server.js`, then restart the Replit app. Only add domains you trust and
have permission to access.

## Limitations
- This demo only fetches HTML pages. It does not proxy arbitrary scripts,
  downloads, WebSockets, streaming, or all CSS/assets.
- Some sites will not work in an embedded frame due to their own login,
  script, or browser compatibility requirements. Use the browser's New Tab
  fallback for those sites.
- No cookies, login sessions, or personal credentials are forwarded.
- Do not expose this as an unrestricted public proxy. Keep the allowlist
  narrow and review it before adding domains.
