# Phase 7G: Docker Recovery Report

**Result: Docker's Linux engine and container execution are currently verified.** This does not establish that the full local Supabase stack is ready to start. Host resource headroom remains low, PostgreSQL's image is not cached, and no Supabase startup or database operation was attempted.

No Docker reset, prune, volume deletion, WSL unregister, data-directory deletion, migration, remote-project connection, or business-data import was performed.

## Initial Environment Health

Observed on 2026-12-31 during this phase:

- WSL reported version `3.0.5.0`, kernel `6.18.58.1-1`; its only distribution, `docker-desktop`, was `Running` on WSL 2.
- `com.docker.service` is not installed (`sc.exe query com.docker.service` returned error 1060). Docker Desktop is running through its per-user/WSL2 mode; this result alone is not an engine failure.
- Host RAM was 7.82 GB total. Free RAM fluctuated from 0.61 GB to 0.76 GB during checks. C: had 4.12 GB free of 237.1 GB.
- Docker reported 8 local images, 0 containers, and 0 volumes. The cached images included Supabase Realtime, Edge Runtime, GoTrue, Mailpit, Logflare, Vector, PostgREST, and Kong. No PostgreSQL image was cached.

## Root Cause Assessment

The previous Docker Desktop log captured a real containerd crash: `service containerd failed`, a `SIGBUS: bus error` / unexpected fault address, a fatal Docker Desktop error dialog, containerd socket connection-refused errors, VM poweroff, and closure of the Linux engine pipe.

Current logs show the Docker VM/containerd initialized again around 06:21, and Docker Desktop/backend processes were running by approximately 07:20. The engine was already running at the start of this phase. **The recovery trigger is unknown**; this phase did not start or restart Docker Desktop and cannot attribute the successful restart to a specific action or person.

The most likely cause of the earlier outage remains a Docker Desktop embedded containerd crash inside its WSL2 VM. Low available RAM and disk space could have contributed, but no OOM or disk-full event was found in the inspected excerpts. The current successful engine and smoke test show that the earlier crash is not presently preventing container execution; they do not prove the crash cannot recur.

## Recovery Actions Performed

- No Docker Desktop or WSL startup/restart action was needed or performed: both were already running when rechecked.
- Read-only checks inspected Windows memory/disk, Docker service/process/context/pipe/engine state, WSL version/distribution state, Docker resources, image inventory, and recent Docker logs.
- One bounded, auto-removed container smoke test succeeded, as detailed below.
- No containers or volumes existed before the smoke test. The post-test inventory again showed no containers or volumes.

## Commands Executed

Read-only checks included:

- `Get-CimInstance Win32_OperatingSystem` for Windows version and available/total RAM.
- `[System.IO.DriveInfo]::new('C:\')` for C: free and total capacity.
- `Get-Process` and `sc.exe query com.docker.service` for Desktop process/service state.
- `wsl.exe --status`, `wsl.exe --version`, and `wsl.exe --list --verbose`.
- `docker context show`, `docker context ls`, `Test-Path '\\.\pipe\dockerDesktopLinuxEngine'`, and `docker info`.
- `docker ps -a`, `docker volume ls`, and `docker image ls` before/after the smoke test.
- Read-only searches of recent files under `%LOCALAPPDATA%\Docker\log` for containerd, panic, shutdown, OOM, and disk-full evidence.

Container checks:

- First attempt: `docker run --pull=never --rm --memory=64m --cpus=0.5 --entrypoint /bin/sh public.ecr.aws/supabase/postgrest:v16.8 -c "printf 'clientflow-docker-smoke-ok\n'"`. It failed with exit 127 because the minimal cached image does not contain `/bin/sh`. This was an incorrect executable assumption, not evidence that the daemon failed. `--rm` removed the failed container; no volume was mounted.
- Successful retry: `docker run --pull=never --rm --memory=64m --cpus=0.5 --entrypoint /bin/postgrest public.ecr.aws/supabase/postgrest:v16.8 --version`. It printed `PostgREST 16.8` and exited 0.

## Docker Verification Results

- `docker info`: **passed**, server `29.10.1`, Docker Desktop.
- Linux engine pipe: **present**.
- WSL Docker distribution: **Running**, WSL 2.
- Container execution and exit: **passed** with the cached PostgREST executable.
- Container cleanup: **passed**; the `--rm` test container is absent afterward.
- Docker resource inventory after test: **0 containers, 0 volumes**. No volume was deleted.
- The first smoke attempt's `/bin/sh` error is resolved by using the image's actual `/bin/postgrest` executable; no image pull was required.

Docker is therefore **recovered at the Linux engine and basic container execution level as of this check**. This statement does not claim that Supabase or PostgreSQL is running.

## Remaining Blockers And Supabase Readiness

**Do not start the full Supabase stack yet.** The engine works, but only 0.76 GB of host RAM and 4.12 GB of C: capacity were available during verification. The local image inventory lacks PostgreSQL and other Supabase services, so stack startup would need additional images and resources. Their download/storage requirements and actual memory load have not been tested; with current headroom, starting the full multi-container stack is not a prudent/safe next step.

The earlier crash could recur under resource pressure. No database or pgTAP verification occurred. Neither existing migration was modified or applied. No remote project was contacted and business CRUD remains unchanged/disabled at the application layer.

## Recommended Next Phase

1. Reclaim host memory and C: disk space using ordinary Windows app/storage management; do not prune Docker resources or delete Docker files.
2. Recheck `docker info`, the Linux pipe, and `wsl.exe --list --verbose` after freeing resources. If containerd panics again, collect Docker Desktop diagnostics and stop; do not factory-reset or unregister the distro.
3. Confirm the revised MVP database-permission plan and test SQL from Phase 7F before applying anything; preserve the rule that authenticated business DML stays disabled until explicitly approved.
4. Once host headroom is adequate, inspect the local Supabase project configuration and image requirements, then start only the unlinked local stack. Confirm PostgreSQL is healthy before applying local migrations or running either pgTAP suite.
5. Record actual migration and pgTAP output separately. Do not claim RLS verification until the PostgreSQL tests execute successfully.
