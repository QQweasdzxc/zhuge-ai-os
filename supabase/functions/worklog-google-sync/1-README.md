# worklog-google-sync (Supabase Edge Function)

Moves the WorkLog <-> Google Calendar sync worker off Render onto Supabase (free tier).

- `index.ts`: single-file bundle (esbuild) of `modules/worklog/native/server/runtime.mjs` from branch
  `review/tf-date-hours-worker-v14-20261113` (b80ec25e) plus the patch in `source-patch-vs-b80ec25e.diff`.
- `entry.mjs.txt`: the entry file used for bundling (`Deno.serve` around `createWorklogSyncRuntime`).
- Patch: timed events get a popup reminder (`WORKLOG_REMINDER_MINUTES`, default 10); a date-only Google event
  turned into a timed one is patched in place (date fields cleared, same event id, no duplicate).

## Secrets (Edge Function secrets, never committed)
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, WORKLOG_SYNC_ENCRYPTION_KEY, WORKLOG_GOOGLE_CALENDAR_ID,
WORKLOG_SYNC_ALLOWED_ORIGINS, WORKLOG_SYNC_SCHEDULER_SECRET, WORKLOG_GOOGLE_SYNC_ENABLED=true,
optional WORKLOG_REMINDER_MINUTES. SUPABASE_URL / SERVICE_ROLE are provided by the platform.

## Deploy
Deploy with JWT verification off (the function checks its own bearer):
`supabase functions deploy worklog-google-sync --no-verify-jwt`
Schedule: `pg_cron` every 5 minutes calling the function via `pg_net` (see migration file).
