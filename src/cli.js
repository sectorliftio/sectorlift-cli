import { readFileSync } from 'node:fs';
import { commands } from './commands.js';

export const version = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
).version;

export const DEFAULT_BASE_URL = 'https://sectorlift.io';

class CliError extends Error {
  constructor(message, { code = 'error', status, resolution, exitCode = 1 } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.resolution = resolution;
    this.exitCode = exitCode;
  }
}

function usage(message) {
  return new CliError(message, { code: 'invalid_arguments', exitCode: 2 });
}

const lookup = new Map();
for (const [name, command] of Object.entries(commands)) {
  lookup.set(name, { name, ...command });
  for (const alias of command.aliases) lookup.set(alias, { name, ...command });
}

function getCommand(name) {
  const command = lookup.get(name);
  if (!command) {
    throw usage('Unknown command: ' + name + '. Run "sectorlift --help" to see available commands.');
  }
  return command;
}

function paginated(command) {
  return command.params.some((p) => p.name === 'cursor');
}

export function help(name) {
  if (!name) {
    const lines = [
      'SectorLift CLI - official, read-only access to public SectorLift information.',
      '',
      'Usage: sectorlift <command> [options]',
      '',
      'Commands:',
    ];
    for (const [key, c] of Object.entries(commands)) {
      const label = key + (c.positional ? ' ' + c.positional.label : '');
      const aliases = c.aliases.length ? ' (alias: ' + c.aliases.join(', ') + ')' : '';
      lines.push('  ' + label.padEnd(22) + c.description + aliases);
    }
    lines.push(
      '',
      'Options:',
      '  --json              Print JSON output',
      '  --base-url <url>    Use another SectorLift API host (default: ' + DEFAULT_BASE_URL + ')',
      '  -h, --help          Show help; use "sectorlift <command> --help" for command options',
      '  -v, --version       Show the CLI version',
      '',
      'No account or API key is required. This CLI only reads public information.',
      'Docs: https://sectorlift.io/developers'
    );
    return lines.join('\n');
  }

  const c = getCommand(name);
  const lines = [
    'Usage: sectorlift ' + c.name + (c.positional ? ' ' + c.positional.label : '') + ' [options]',
    '',
    c.description + '.',
  ];
  if (c.aliases.length) lines.push('Alias: ' + c.aliases.join(', '));
  lines.push('', 'Options:');
  for (const p of c.params) {
    lines.push('  --' + p.name + ' <value>  ' + p.description + (p.required ? ' (required)' : ''));
    if (p.enum) lines.push('      Values: ' + p.enum.join(' | '));
  }
  if (paginated(c)) lines.push('  --all           Fetch every page, following pagination cursors');
  lines.push(
    '  --json          Print JSON output',
    '  --base-url <url>  Use another SectorLift API host (default: ' + DEFAULT_BASE_URL + ')',
    '  -h, --help      Show this help'
  );
  return lines.join('\n');
}

export function normalizeBaseUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw usage('Invalid --base-url. Use an absolute HTTP or HTTPS URL, such as https://sectorlift.io.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw usage('Invalid --base-url. Only HTTP and HTTPS URLs are supported.');
  }
  if (url.username || url.password || url.search || url.hash || /[?#]/.test(input)) {
    throw usage('Invalid --base-url. Do not include credentials, a query string, or a fragment.');
  }
  const path = url.pathname.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
  return url.origin + path;
}

function validateParam(p, value) {
  if (typeof value !== 'string') throw usage('Missing value for --' + p.name + '.');
  if (p.name === 'limit') {
    const n = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < p.minimum || n > p.maximum) {
      throw usage('--limit must be an integer from ' + p.minimum + ' to ' + p.maximum + '.');
    }
    return String(n);
  }
  if (!value.trim()) throw usage('--' + p.name + ' must not be empty.');
  if (p.maxLength && value.length > p.maxLength) {
    throw usage('--' + p.name + ' must be at most ' + p.maxLength + ' characters.');
  }
  if (p.enum && !p.enum.includes(value)) {
    throw usage('Invalid --' + p.name + ' value: ' + value + '. Choose one of: ' + p.enum.join(', ') + '.');
  }
  return value;
}

function parse(argv) {
  // Identify the command first so flags can appear before or after it.
  let commandName;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      if (!commandName && i + 1 < argv.length) commandName = argv[i + 1];
      break;
    }
    if (arg === '--base-url') {
      i++;
      continue;
    }
    if (arg.startsWith('-')) {
      // Before the command, only global options are meaningful.
      continue;
    }
    commandName = arg;
    break;
  }

  if (commandName === 'help') {
    const idx = argv.indexOf('help', argv[0] === '--base-url' ? 2 : 0);
    const rest = argv.slice(idx + 1);
    if (rest.length > 1) throw usage('Usage: sectorlift help [command]');
    return { action: 'help', name: rest[0] };
  }

  const command = commandName === undefined ? null : getCommand(commandName);
  const params = new Map();
  const positionals = [];
  let json = false;
  let wantHelp = false;
  let wantVersion = false;
  let all = false;
  let baseUrl = DEFAULT_BASE_URL;
  let seenBase = false;
  let seenCommand = false;
  let end = false;

  const setParam = (key, value) => {
    const p = command?.params.find((item) => item.name === key);
    if (!p) {
      throw usage('Unknown option: --' + key + (command ? ' for "' + command.name + '".' : '.'));
    }
    if (params.has(key)) throw usage('Duplicate value for --' + key + '.');
    params.set(key, validateParam(p, value));
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!end && arg === '--') {
      end = true;
      continue;
    }
    if (!end && (arg === '--json' || arg === '--help' || arg === '-h' ||
        arg === '--version' || arg === '-v' || arg === '--all')) {
      if (arg === '--json') json = true;
      if (arg === '--help' || arg === '-h') wantHelp = true;
      if (arg === '--version' || arg === '-v') wantVersion = true;
      if (arg === '--all') {
        if (!command || !paginated(command)) throw usage('--all is only available for services, agents, blog, and faqs.');
        all = true;
      }
      continue;
    }
    if (!end && arg.startsWith('-')) {
      if (!arg.startsWith('--')) throw usage('Unknown option: ' + arg + '. Run "sectorlift --help".');
      const eq = arg.indexOf('=');
      const key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
      let value;
      if (eq !== -1) {
        value = arg.slice(eq + 1);
      } else {
        if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
          throw usage('Missing value for --' + key + '.');
        }
        value = argv[++i];
      }
      if (key === 'base-url') {
        if (seenBase) throw usage('Duplicate value for --base-url.');
        seenBase = true;
        baseUrl = normalizeBaseUrl(value);
      } else {
        setParam(key, value);
      }
      continue;
    }
    if (!seenCommand) {
      seenCommand = true;
      continue;
    }
    positionals.push(arg);
  }

  if (wantHelp) return { action: 'help', name: command?.name };
  if (wantVersion) return { action: 'version' };
  if (!command) return { action: 'help' };

  if (positionals.length) {
    if (!command.positional) throw usage('Unexpected argument for "' + command.name + '": ' + positionals[0]);
    if (!command.positional.multi && positionals.length > 1) {
      throw usage('Too many arguments for "' + command.name + '".');
    }
    let value = positionals.join(' ');
    if (command.positional.lowercase) value = value.toLowerCase();
    setParam(command.positional.name, value);
  }
  for (const p of command.params) {
    if (p.required && !params.has(p.name)) {
      throw usage('Missing required ' + p.name + '. Run "sectorlift ' + command.name + ' --help".');
    }
  }
  for (const [key, value] of Object.entries(command.fixed || {})) params.set(key, value);
  return { action: 'run', command, params, json, all, baseUrl };
}

// Remove terminal control sequences and characters from human-readable output.
function clean(value) {
  return String(value)
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '');
}

function label(key) {
  const special = { sameAs: 'Profiles', openapi: 'OpenAPI', mcp: 'MCP', faqs: 'FAQs' };
  if (Object.hasOwn(special, key)) return special[key];
  const text = key.replace(/_/g, ' ');
  if (key === 'id') return 'ID';
  if (key === 'url') return 'URL';
  if (key.endsWith('_url')) {
    const prefix = key.slice(0, -4).replace(/_/g, ' ');
    return prefix.charAt(0).toUpperCase() + prefix.slice(1) + ' URL';
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function renderObject(obj, indent = 0, preferredTitle = true) {
  const pad = ' '.repeat(indent);
  const lines = [];
  const titleKey = preferredTitle
    ? ['name', 'title', 'question'].find((k) => typeof obj[k] === 'string' && obj[k])
    : undefined;
  if (titleKey) lines.push(pad + clean(obj[titleKey]));
  const bodyPad = titleKey ? pad + '  ' : pad;
  for (const [key, value] of Object.entries(obj)) {
    if (key === titleKey || value === null || value === undefined) continue;
    if (Array.isArray(value) || typeof value === 'object') {
      if (indent === 0 && !titleKey && lines.length) lines.push('');
      lines.push(bodyPad + label(key) + ':');
      const nested = render(value, bodyPad.length + 2, false);
      if (nested) lines.push(nested);
      if (indent === 0 && !titleKey) lines.push('');
    } else {
      if (key === 'answer') {
        lines.push(bodyPad + clean(value).replace(/\n/g, '\n' + bodyPad));
      } else {
        lines.push(bodyPad + label(key) + ': ' + clean(value).replace(/\n/g, '\n' + bodyPad));
      }
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '');
}

function render(value, indent = 0, top = true) {
  const pad = ' '.repeat(indent);
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    if (!value.length) return pad + 'No results.';
    if (value.every((item) => item === null || typeof item !== 'object')) {
      return value.map((item) => pad + '- ' + clean(item).replace(/\n/g, '\n' + pad + '  ')).join('\n');
    }
    return value.map((item) => render(item, indent, false)).join('\n\n');
  }
  if (typeof value !== 'object') return pad + clean(value);

  if (top && typeof value.content === 'string' && typeof value.title === 'string') {
    const lines = [clean(value.content).trimEnd()];
    if (value.url) lines.push('', 'URL: ' + clean(value.url));
    return lines.join('\n');
  }
  if (top && Array.isArray(value.results) && value._meta) {
    return render({
      results: value.results.map((r) => ({
        title: r.name || r.title,
        url: r.url,
        excerpt: r.text,
      })),
    }, indent, true);
  }
  if (top && (Array.isArray(value.items) || Array.isArray(value.results))) {
    const list = value.items || value.results;
    const parts = [render(list, indent, false)];
    for (const [key, v] of Object.entries(value)) {
      if (key === 'items' || key === 'results' || key === 'pagination') continue;
      parts.push(renderObject({ [key]: v }, indent, false));
    }
    if (value.pagination?.has_more && value.pagination.next_cursor) {
      parts.push('More results available. Use --all or --cursor ' + clean(value.pagination.next_cursor) + '.');
    }
    return parts.filter(Boolean).join('\n\n');
  }
  return renderObject(value, indent, true);
}

function normalizeTerms(value) {
  // Match SectorLift's current terminology in the public overview's older wording.
  if (typeof value === 'string') {
    return value.replace(/\bwork alongside the bots\b/g, 'work alongside the agents');
  }
  if (Array.isArray(value)) return value.map(normalizeTerms);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeTerms(item)]));
  }
  return value;
}

export function format(value) {
  return render(normalizeTerms(value));
}

async function getJson(url, { fetchImpl, timeoutMs }) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new CliError('Request to ' + new URL(url).origin + ' timed out.', { code: 'timeout' }));
    }, timeoutMs);
  });

  const request = async () => {
    let current = new URL(url);
    let response;
    for (let redirects = 0; ; redirects++) {
      response = await fetchImpl(current.href, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'sectorlift-cli/' + version,
        },
        redirect: 'manual',
        credentials: 'omit',
        signal: controller.signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || redirects >= 5) {
          throw new CliError('Unexpected redirect from the API.', { code: 'redirect_error', status: response.status });
        }
        const next = new URL(location, current);
        if (!['http:', 'https:'].includes(next.protocol) || next.username || next.password) {
          throw new CliError('The API redirected to an unsupported URL.', { code: 'redirect_error' });
        }
        if (current.protocol === 'https:' && next.protocol !== 'https:') {
          throw new CliError('The API redirected from HTTPS to an insecure URL.', { code: 'redirect_error' });
        }
        if (next.origin !== current.origin) {
          throw new CliError('The API redirected to another host: ' + next.origin + '. Use --base-url to select that host.', {
            code: 'redirect_error', status: response.status,
          });
        }
        await response.body?.cancel();
        current = next;
        continue;
      }
      break;
    }

    const body = await response.text();
    let data;
    let valid = true;
    try {
      data = JSON.parse(body);
    } catch {
      valid = false;
    }
    if (!response.ok) {
      const detail = valid && data && typeof data === 'object' ? data.error : undefined;
      const message = detail && typeof detail.message === 'string'
        ? detail.message
        : 'Request failed with HTTP ' + response.status + (response.statusText ? ' ' + response.statusText : '') + '.';
      let resolution = detail && typeof detail.resolution === 'string' ? detail.resolution : undefined;
      if (response.status === 429) {
        const retry = response.headers.get('retry-after');
        if (retry) resolution = 'Retry after ' + (/^\d+$/.test(retry) ? retry + ' seconds' : retry) + '.';
      }
      throw new CliError(
        (detail && typeof detail.message === 'string' ? 'HTTP ' + response.status + ': ' : '') + message,
        {
          code: detail && typeof detail.code === 'string' ? detail.code : 'http_error',
          status: response.status,
          resolution,
        }
      );
    }
    if (!valid || data === null || typeof data !== 'object') {
      throw new CliError('The API returned an invalid JSON response.', { code: 'invalid_response', status: response.status });
    }
    return data;
  };

  try {
    return await Promise.race([request(), timeout]);
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError('Could not read from ' + new URL(url).origin + ': ' + (error?.cause?.message || error?.message || String(error)), {
      code: 'network_error',
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildUrl(baseUrl, path, params) {
  const url = new URL(baseUrl + path);
  for (const [key, value] of params) url.searchParams.set(key, value);
  return url;
}

export async function run(argv, options = {}) {
  const {
    fetchImpl = globalThis.fetch,
    stdout = process.stdout,
    stderr = process.stderr,
    timeoutMs = 15000,
  } = options;
  try {
    const parsed = parse(argv);
    if (parsed.action === 'help') {
      stdout.write(help(parsed.name) + '\n');
      return 0;
    }
    if (parsed.action === 'version') {
      stdout.write(version + '\n');
      return 0;
    }
    const { command, params, json, all, baseUrl } = parsed;
    let data = await getJson(buildUrl(baseUrl, command.path, params), { fetchImpl, timeoutMs });

    if (all) {
      if (!Array.isArray(data.items) || !data.pagination) {
        throw new CliError('The API returned an invalid paginated response.', { code: 'invalid_response' });
      }
      const items = [...data.items];
      const seen = new Set(params.has('cursor') ? [params.get('cursor')] : []);
      let pages = 1;
      while (data.pagination?.has_more) {
        const cursor = data.pagination.next_cursor;
        if (typeof cursor !== 'string' || !cursor || seen.has(cursor) || pages >= 1000) {
          throw new CliError('The API returned invalid or repeated pagination data.', { code: 'invalid_response' });
        }
        seen.add(cursor);
        const nextParams = new Map(params);
        nextParams.set('cursor', cursor);
        data = await getJson(buildUrl(baseUrl, command.path, nextParams), { fetchImpl, timeoutMs });
        if (!Array.isArray(data.items) || !data.pagination) {
          throw new CliError('The API returned an invalid paginated response.', { code: 'invalid_response' });
        }
        items.push(...data.items);
        pages++;
      }
      data = {
        ...data,
        items,
        pagination: { ...data.pagination, next_cursor: null, has_more: false },
      };
    }
    stdout.write((json ? JSON.stringify(normalizeTerms(data), null, 2) : format(data)) + '\n');
    return 0;
  } catch (error) {
    const known = error instanceof CliError;
    const details = {
      code: known ? error.code : 'unexpected_error',
      message: error?.message || String(error),
      ...(known && error.status ? { status: error.status } : {}),
      ...(known && error.resolution ? { resolution: error.resolution } : {}),
    };
    // Ignore values supplied to options when deciding whether JSON errors were requested.
    let json = false;
    for (let i = 0; i < argv.length; i++) {
      if (argv[i] === '--') break;
      if (argv[i] === '--json') json = true;
      else if (argv[i].startsWith('--') && !argv[i].includes('=') &&
               !['--all', '--help'].includes(argv[i])) i++;
    }
    if (json) {
      stderr.write(JSON.stringify({ error: details }, null, 2) + '\n');
    } else {
      stderr.write('Error: ' + clean(details.message) + '\n');
      if (details.resolution) stderr.write(clean(details.resolution) + '\n');
    }
    return known ? error.exitCode : 1;
  }
}
