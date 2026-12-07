const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

export function callbackOrigin(environment: Record<string, string | undefined>) {
  let value = environment.NOD_CALLBACK_ORIGIN?.trim();
  if (!value) {
    const name = environment.CODESPACE_NAME;
    const domain = environment.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
    if (name || domain) {
      if (!name || !domain)
        throw new Error('Both Codespaces origin environment values must be available.');
      value = `https://${name}-5173.${domain}`;
    }
  }
  if (!value) return undefined;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('NOD_CALLBACK_ORIGIN must be an HTTPS or local HTTP origin.');
  }
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    (url.protocol === 'http:' && !loopbackHosts.has(url.hostname.toLowerCase())) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (value !== url.origin && value !== `${url.origin}/`)
  )
    throw new Error('NOD_CALLBACK_ORIGIN must be an HTTPS origin, or local HTTP, without paths.');

  return url.origin;
}
