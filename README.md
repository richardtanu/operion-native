# operion-fe

## Building an APK for SIT

The SIT backend runs on Render's free plan with its database on Supabase (backend repo,
README.md, "SIT on Render and Supabase"). The `sit` build profile in `eas.json` makes an
Android APK that talks to it, shared through EAS internal distribution: anyone with the
build's link or QR code installs it, no Play Store.

```powershell
eas build --platform android --profile sit
```

EAS prints the link when the build finishes; it's also under the project's Builds on
expo.dev (account `richardtanus-organization`, project Operion). The first build makes the
app's signing key and keeps it on EAS: every later build is signed with the same key, so
an installed APK updates in place.

The backend address is baked into the APK when it's built (`EXPO_PUBLIC_API_BASE_URL` in
the profile; `.env` is not uploaded to EAS). If the Render address changes, update the
`sit` profile and build again.

Render's free server sleeps after 15 minutes without a request and takes a minute or more
to wake, so the first sign-in after a quiet spell can be slow (the backend repo has a
workflow that keeps it awake).

`production` points at the Railway server, the main host, which is down for now.
