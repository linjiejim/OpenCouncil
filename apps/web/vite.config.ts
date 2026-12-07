import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Cloudflare Web Analytics. CF_WEB_ANALYTICS ("domain=token", several joined by commas) is a
 * repository variable only the deploy build reads, so forks, local builds and previews ship no
 * beacon. The token is public (every page carries it): a variable, not a secret. The beacon loads
 * only on that domain or its subdomains.
 */
function cfWebAnalytics(spec = process.env.CF_WEB_ANALYTICS?.trim()): Plugin {
  const sites: Record<string, string> = {};
  for (const entry of spec ? spec.split(',') : []) {
    const [domain = '', token = ''] = entry.trim().split('=');
    if (!/^[a-z0-9.-]+$/.test(domain) || !/^[0-9a-f]{32}$/.test(token))
      throw new Error(`CF_WEB_ANALYTICS: bad entry "${entry}"`);
    sites[domain] = token;
  }
  const loader = `(function(m,h){for(var d in m)if(h===d||h.endsWith("."+d)){var s=document.createElement("script");s.defer=true;s.src="https://static.cloudflareinsights.com/beacon.min.js";s.setAttribute("data-cf-beacon",JSON.stringify({token:m[d]}));document.head.appendChild(s);return}})(${JSON.stringify(sites)},location.hostname)`;
  return {
    name: 'cf-web-analytics',
    apply: 'build',
    transformIndexHtml: () =>
      Object.keys(sites).length ? [{ tag: 'script', children: loader, injectTo: 'head' }] : [],
  };
}

export default defineConfig(({ mode }) => {
  // The API reads API_PORT from the repo-root .env; proxy to the same port.
  const env = loadEnv(mode, fileURLToPath(new URL('../..', import.meta.url)), '');
  return {
    plugins: [react(), tailwindcss(), cfWebAnalytics()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: `http://localhost:${env.API_PORT || 3001}`,
          changeOrigin: true,
        },
      },
    },
  };
});
