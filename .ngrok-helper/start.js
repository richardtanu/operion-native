// One-command phone testing (tunnel.cmd): starts Metro with Expo's own
// tunnel, and lets the app reach the backend through Metro, so ONE public
// address carries both. Start the backend first (.\mvnw.cmd spring-boot:run
// in the backend repo).
//
// Why Expo's tunnel (24 Dec 2026): Cloudflare's free quick tunnels, used
// before, stopped working from the phone's hotspot. Their address took about
// 13 minutes to exist in DNS and the tunnel was dropped soon after ("Tunnel
// not found"), so Expo Go never reached it. Expo's tunnel answered at once.
// The old script is kept: "tunnel.cmd cloudflare" runs start-cloudflare.js.
// The phone can't reach the laptop directly over the hotspot either: this
// laptop's firewall blocks incoming connections (company policy).
//
// How the backend is reached: Expo's tunnel only forwards Metro (port 8081).
// metro.config.js forwards /api/... and /uploads-local... to the backend on
// localhost:8080 when OPERION_BACKEND_PROXY is set, and api/env.ts turns
// EXPO_PUBLIC_API_BASE_URL=metro into "<this Metro's public address>/api" on
// the phone, because the address isn't known until Expo's tunnel is up.
//
// Needs `npx expo login` once (Expo's tunnel uses the Expo account).
// Must run in a real terminal window: the QR code is printed there.
const { spawn } = require('child_process');
const https = require('https');
const path = require('path');
const qrcode = require('qrcode-terminal');

const PROJECT_DIR = path.resolve(__dirname, '..');
const BACKEND = 'http://localhost:8080';

console.log('Starting Metro with Expo\'s tunnel; the backend goes through Metro at /api...\n');

// One quoted command string with shell: true, as before (the repo lives
// under "C:\richards stuff\", and an unquoted path splits at the space).
const metro = spawn('npx expo start --tunnel', {
  cwd: PROJECT_DIR,
  shell: true,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    // Wins over .env: Expo's env loader never overwrites a variable already set.
    EXPO_PUBLIC_API_BASE_URL: 'metro',
    OPERION_BACKEND_PROXY: BACKEND,
  },
});

let publicUrl = null;
let qrShown = false;

function showQr(reachable) {
  if (qrShown) return;
  qrShown = true;
  const expUrl = publicUrl.replace('https://', 'exp://');
  console.log('\n' + '='.repeat(60));
  if (!reachable) console.log('WARNING: the tunnel did not answer yet from this laptop; it may still be starting.');
  console.log('Scan this in Expo Go, or use "Enter URL manually":');
  console.log(expUrl);
  console.log('App talks to the backend at: ' + publicUrl + '/api  ->  ' + BACKEND);
  console.log('='.repeat(60) + '\n');
  qrcode.generate(expUrl, { small: true });
  console.log('\n(Leave this window open - closing it stops Metro and the tunnel.)\n');
}

// Show the QR code only once the public address answers, so a scan never
// hits an address that doesn't work yet. Give up waiting after a minute.
function waitUntilReachable(startedAt = Date.now()) {
  https
    .get(publicUrl + '/status', (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => {
        if (body.includes('packager-status:running')) showQr(true);
        else retry(startedAt);
      });
    })
    .on('error', () => retry(startedAt));
}
function retry(startedAt) {
  if (Date.now() - startedAt > 60_000) return showQr(false);
  setTimeout(() => waitUntilReachable(startedAt), 2000);
}

// Expo prints "Waiting on https://<address>" once the tunnel is up. Colour
// codes are stripped and the last few hundred characters kept, so a line
// split across two chunks still matches.
let tail = '';
function watch(out, chunk) {
  const text = chunk.toString();
  out.write('[metro] ' + text);
  tail = (tail + text.replace(/\x1b\[[0-9;]*m/g, '')).slice(-600);
  if (!publicUrl) {
    const match = tail.match(/Waiting on (https:\/\/[^\s]+)/);
    if (match) {
      publicUrl = match[1].replace(/\/$/, '');
      waitUntilReachable();
    }
  }
  if (/Tunnel connection has been closed/.test(text)) {
    console.log('\n' + '!'.repeat(60));
    console.log('The tunnel was closed (often a dropped connection).');
    console.log('Press Ctrl+C, run tunnel.cmd again, and scan the new code.');
    console.log('!'.repeat(60) + '\n');
  }
}
metro.stdout.on('data', (chunk) => watch(process.stdout, chunk));
metro.stderr.on('data', (chunk) => watch(process.stderr, chunk));
metro.on('exit', (code) => {
  console.log('\nMetro stopped' + (code ? ' (exit code ' + code + ')' : '') + '.');
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  metro.kill();
  process.exit(0);
});
