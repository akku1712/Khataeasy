import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2];
if (target !== 'app' && target !== 'admin') {
  console.error('Usage: node scripts/prepare-cloudflare-pages.mjs <app|admin>');
  process.exit(1);
}

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, target === 'app' ? 'dist-cf-app' : 'dist-cf-admin');

if (!fs.existsSync(path.join(distDir, 'index.html')) || !fs.existsSync(path.join(distDir, 'admin.html'))) {
  console.error('Error: Both dist/index.html and dist/admin.html must exist before staging Cloudflare Pages output.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(distDir, outDir, { recursive: true });

if (target === 'app') {
  // Isolate consumer site: never expose admin.html on bsmofficial.in
  fs.rmSync(path.join(outDir, 'admin.html'), { force: true });

  const redirects = [
    '/privacy /privacy.html 200',
    '/terms /terms.html 200',
    '/* /index.html 200',
    '',
  ].join('\n');

  const headers = [
    '/*',
    '  X-Frame-Options: DENY',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), geolocation=(), microphone=(self)',
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/index.html',
    '  Cache-Control: no-cache, must-revalidate',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, '_redirects'), redirects, 'utf8');
  fs.writeFileSync(path.join(outDir, '_headers'), headers, 'utf8');
  console.log(`Prepared Cloudflare Pages Main App output at ${path.relative(rootDir, outDir)}/`);
} else {
  // Promote dist/admin.html -> index.html for isolated khataeasy-admin.pages.dev (and preserved admin.bsmofficial.in) root serving
  const adminSrc = path.join(outDir, 'admin.html');
  const rootIndex = path.join(outDir, 'index.html');
  fs.copyFileSync(adminSrc, rootIndex);
  fs.rmSync(adminSrc, { force: true });
  fs.rmSync(path.join(outDir, 'privacy.html'), { force: true });
  fs.rmSync(path.join(outDir, 'terms.html'), { force: true });

  const redirects = [
    '/* /index.html 200',
    '',
  ].join('\n');

  const headers = [
    '/*',
    '  X-Robots-Tag: noindex, nofollow',
    '  X-Frame-Options: DENY',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), geolocation=(), microphone=()',
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/index.html',
    '  Cache-Control: no-store',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, '_redirects'), redirects, 'utf8');
  fs.writeFileSync(path.join(outDir, '_headers'), headers, 'utf8');
  console.log(`Prepared Cloudflare Pages Admin Console output at ${path.relative(rootDir, outDir)}/`);
}
