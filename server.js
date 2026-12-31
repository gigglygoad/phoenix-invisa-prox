const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, "public");

// Only these exact hostnames (and their subdomains) can be fetched.
// Edit this list deliberately; do not turn this into an unrestricted proxy.
const ALLOWED_HOSTS = [
  "wikipedia.org",
  "play2048.co",
  "aether.com"
];

function isAllowed(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return ALLOWED_HOSTS.some((domain) => host === domain || host.endsWith("." + domain));
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function proxyUrl(url) {
  return "/proxy?url=" + encodeURIComponent(url);
}

function rewriteHtml(html, baseUrl) {
  // Rewrite ordinary navigational and media URLs only when their destination
  // is on the approved host list. Other links remain ordinary direct links.
  return html.replace(
    /\b(href|src|action)\s*=\s*(["'])(.*?)\2/gi,
    (whole, attr, quote, value) => {
      if (!value || /^(#|data:|blob:|javascript:|mailto:|tel:)/i.test(value)) return whole;
      try {
        const absolute = new URL(value, baseUrl);
        if (!["http:", "https:"].includes(absolute.protocol) || !isAllowed(absolute.hostname)) return whole;
        return `${attr}=${quote}${proxyUrl(absolute.href)}${quote}`;
      } catch {
        return whole;
      }
    }
  );
}

async function fetchApproved(target, redirects = 0) {
  if (redirects > 4) throw new Error("Too many redirects");
  const url = new URL(target);

  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS are supported");
  if (url.username || url.password) throw new Error("Credentials in URLs are not allowed");
  if (!isAllowed(url.hostname)) throw new Error("This website is not on the approved list");

  const upstream = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: {
      "Accept": "text/html,application/xhtml+xml",
      "User-Agent": "PhoenixOS-InvisaProxy/1.0"
    },
    signal: AbortSignal.timeout(12000)
  });

  if ([301, 302, 303, 307, 308].includes(upstream.status)) {
    const location = upstream.headers.get("location");
    if (!location) throw new Error("The website returned an invalid redirect");
    const next = new URL(location, url).href;
    return fetchApproved(next, redirects + 1);
  }

  const contentType = upstream.headers.get("content-type") || "";
  if (!upstream.ok) throw new Error(`Website returned HTTP ${upstream.status}`);
  if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    throw new Error("This demo proxy currently supports HTML pages only");
  }

  const body = await upstream.text();
  if (body.length > 3_000_000) throw new Error("Page is too large for this demo proxy");
  return { body, url: url.href };
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (requestUrl.pathname === "/health") {
    return send(res, 200, JSON.stringify({ ok: true, allowedHosts: ALLOWED_HOSTS }));
  }

  if (requestUrl.pathname === "/proxy") {
    const target = requestUrl.searchParams.get("url");
    if (!target) return send(res, 400, JSON.stringify({ error: "Missing url parameter" }));
    try {
      const result = await fetchApproved(target);
      const html = rewriteHtml(result.body, result.url);
      // Remove upstream frame restrictions so the approved page can render
      // inside the Phoenix browser. The browser iframe is sandboxed separately.
      return send(res, 200, html, "text/html; charset=utf-8");
    } catch (error) {
      return send(res, 400, JSON.stringify({ error: error.message }));
    }
  }

  if (requestUrl.pathname === "/" || requestUrl.pathname === "/index.html") {
    const file = path.join(ROOT, "index.html");
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    });
    return fs.createReadStream(file).pipe(res);
  }

  return send(res, 404, JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Phoenix OS + Invisa Proxy listening on port ${PORT}`);
  console.log(`Approved hosts: ${ALLOWED_HOSTS.join(", ")}`);
});
