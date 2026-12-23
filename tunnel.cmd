@echo off
rem Invoke by FULL PATH: "C:\richards stuff\operion-mobile\tunnel.cmd"
rem (bare "tunnel.cmd" from inside the folder won't resolve on this machine -
rem  same current-directory execution restriction as dev.cmd.)
rem
rem Phone testing in one command (start the backend first): Metro with Expo's
rem own tunnel, the backend reached through Metro at /api, and a QR code for
rem Expo Go once the address answers. Needs "npx expo login" once. Must run
rem in a real terminal window (the QR code is printed there). Ctrl+C stops it.
rem
rem   tunnel.cmd             Expo's tunnel (default, since 24 Dec 2026)
rem   tunnel.cmd cloudflare  the old Cloudflare quick tunnels (start-cloudflare.js)
rem
rem Uses the Node already on PATH: Expo SDK 58 needs Node 22.13+ or 24.3+.
rem %~dp0 is this script's own folder, so this works wherever the repo lives.
if /i "%~1"=="cloudflare" (
  node "%~dp0.ngrok-helper\start-cloudflare.js"
) else (
  node "%~dp0.ngrok-helper\start.js"
)
