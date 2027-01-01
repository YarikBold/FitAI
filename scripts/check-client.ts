import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const restricted =
  /(^|\/)(?:\.env(?:\..*)?|\.git|\.vercel|cloud_users_db\.json.*|.*\.(?:sql|sqlite3?|db|bak|dump|pem|p12|key|log|map|tar|gz|zip))$/i;
const rules: [string, RegExp][] = [
  [
    'server configuration',
    /GEMINI_API_KEY|TELEGRAM_(?:BOT_TOKEN|WEBHOOK_SECRET)|ANTIGRAVITY_USERS|SUPABASE_SERVICE_ROLE_KEY/,
  ],
  [
    'credential',
    /sb_secret_[\w-]{16,}|AIza[\w-]{35}|\d{7,15}:[\w-]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  ],
  ['source map', /sourceMappingURL\s*=\s*data:/],
  ['auth link', /[?#&]token_hash=[\w.-]{16,}/],
];

function hasPrivilegedJwt(content: string) {
  for (const match of content.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) {
    try {
      if (JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')).role === 'service_role')
        return true;
    } catch {
      /* Not a JSON token. */
    }
  }
  return false;
}

// Never log a matching line, token, or the contents of a file.
export function checkClient(root: string) {
  const issues: string[] = [];
  function visit(dir: string) {
    for (const file of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = dir + file.name;
      if (restricted.test(path) || file.isSymbolicLink() || !(file.isFile() || file.isDirectory())) {
        issues.push('private file: ' + path);
        continue;
      }
      if (file.isDirectory()) {
        visit(path + '/');
        continue;
      }
      const content = readFileSync(join(root, path), 'utf8');
      for (const [kind, pattern] of rules) if (pattern.test(content)) issues.push(kind + ': ' + path);
      if (hasPrivilegedJwt(content)) issues.push('privileged key: ' + path);
    }
  }
  visit('');
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const issues = checkClient('dist/client');
    for (const issue of issues) console.error(JSON.stringify(issue));
    if (issues.length) process.exitCode = 1;
    else console.log('Checked dist/client');
  } catch {
    console.error('Unreadable build: dist/client');
    process.exitCode = 1;
  }
}
