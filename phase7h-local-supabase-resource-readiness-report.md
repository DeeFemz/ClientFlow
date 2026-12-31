# Phase 7H: Local Supabase Resource Readiness Report

**Assessment: not ready to start the full local Supabase stack reliably.** Docker responds, but Windows has only about 0.79 GB available RAM while Docker's effective memory limit is about 3.74 GiB. C: has 9.15 GB free, which is not a comfortable reserve for the missing service images, image extraction, and local database growth. No images were downloaded, no services were started, and no data or configuration was changed.

## Current Hardware Resources

Measured on 2026-12-31:

- Windows 11 Pro, build `10.0.26300.10253`.
- Physical RAM: **7.82 GiB total; 0.79 GiB available** at the final snapshot. Earlier in this same check it was about 0.72 GiB available, so available memory fluctuates.
- C: capacity: **237.10 GiB total; 9.15 GiB free** at the final snapshot.
- Largest visible working sets at the final snapshot included Memory Compression (~0.99 GiB), two VS Code processes (~0.75 GiB and ~0.36 GiB), and `vmmemWSL` (~0.11 GiB). Other notable processes included Notion, Chrome, Microsoft Defender, Grammarly, and Docker Desktop. These are point-in-time working sets, not complete estimates of reclaimable memory; the Memory Compression figure is not a separate application workload.
- No user `.wslconfig` file was present, so there is no user-defined WSL memory, swap, or processor cap to report.

## Docker And WSL Allocation

- Docker engine: server `29.10.1`, Docker Desktop; selected context is `desktop-linux`.
- `docker info` reported **8 CPUs** and **4,009,394,176 bytes** of memory available to the Linux engine (about **3.74 GiB**). This is the effective daemon view, which is more current than Phase 7G's historical Docker settings snapshot.
- Docker's Linux data root is `/var/lib/docker`.
- Windows Docker data is under `%LOCALAPPDATA%\Docker\wsl`. The observed `docker_data.vhdx` has a **7.80 GiB logical size** and `main\ext4.vhdx` is **0.10 GiB logical size**. Logical VHDX size is not the same as actual allocated host disk blocks.
- `C:\ProgramData\DockerDesktop\vm-data` and `%LOCALAPPDATA%\Docker\vm-data` were not present when checked. The observed user WSL VHDX path is the relevant current Docker storage location.
- WSL version is `3.0.5.0`, kernel `6.18.58.1-1`; `docker-desktop` is WSL 2. At the initial WSL check the distro was stopped; querying Docker brought it to `Running`. The final `vmmemWSL` working set was about **0.11 GiB**. This only reflects that snapshot and does not predict full-stack peak memory.
- Docker Desktop resource settings were inspected without changing them. The current effective CPU/memory allocation was obtained from `docker info`; the user settings JSON did not expose resource fields directly. No resource limits were changed.

## Docker Storage Usage

Read-only `docker system df` reported:

| Resource | Current usage |
| --- | ---: |
| Images | 8 images, 3.223 GB; all listed as reclaimable because no containers are active |
| Containers | 0 B; zero containers |
| Local volumes | 0 B; zero volumes |
| Build cache | 0 B |

The 8 cached images are Supabase Realtime (560 MB), Edge Runtime (1.13 GB), GoTrue (97.4 MB), Mailpit (50.7 MB), Logflare (914 MB), Vector (224 MB), PostgREST (41.1 MB), and Kong (203 MB). PostgreSQL is not cached. The image sizes shown by Docker can include shared layers; they should not be summed with VHDX logical size as if those were independent host allocations.

## Additional Supabase Disk Requirement

The stack is missing PostgreSQL and likely other service images (for example Studio, Storage API, image proxy, and database metadata service). Downloaded compressed layers, unpacked image layers, metadata, temporary pull space, and the local database volume all consume Docker's WSL disk.

**Exact additional space cannot be determined from this machine without downloading the missing images**, which is explicitly out of scope. Existing cache usage is 3.223 GB; the missing services will require several additional gigabytes, and the local database will grow after startup/tests. For a reliable attempt, a conservative operational target is to have **at least 15 GiB free on C:** before pulling/starting the stack, then monitor free space. This is a safety reserve recommendation, not an exact vendor minimum. Current free space (9.15 GiB) is about 5.85 GiB below that target.

## Resource Bottlenecks

- **RAM is the primary blocker.** Only about 0.79 GiB is available to Windows at the snapshot, while Docker can use about 3.74 GiB and the machine has 7.82 GiB total. Starting multiple database/API/auth/storage/analytics services risks paging, memory pressure, and another containerd/backend failure. Docker's allocated memory is a limit, not guaranteed free RAM.
- **Disk is tight for image pulls.** 9.15 GiB is positive headroom, but insufficient for a conservative reserve once missing image layers and a writable PostgreSQL volume are included.
- **WSL has no explicit per-user memory cap.** It is using dynamic/default WSL behavior; the Docker engine's effective memory view is available, but WSL's current 0.11 GiB process working set is not a safe estimate of the full stack's peak.
- CPU is not the evident bottleneck: Docker reports 8 CPUs. No CPU adjustment is recommended.

## Safe Recommendations

- Close or reduce ordinary workloads before a later attempt: save work and close unused VS Code windows, excess browser tabs, and apps such as Notion or Creative Cloud when not needed. Recheck available RAM after doing so; do not kill processes blindly.
- Free C: space using Windows Storage settings and files the user has independently identified as disposable. Do not delete Docker directories, images, containers, or volumes, and do not use Docker prune commands.
- For recurring local Supabase development, **16 GiB physical RAM is a practical minimum target; 32 GiB provides better headroom** for Windows, Docker, the application, and database tooling. Hardware upgrade is safer than raising Docker's memory cap on this 8 GiB machine.
- Do not increase Docker memory above its current effective ~3.74 GiB without more physical RAM; doing so could starve Windows. Reducing the limit could prevent PostgreSQL or other services from starting or cause OOM failures. No Docker or WSL resource setting should be changed without reviewing that tradeoff and obtaining approval.
- Do not create a `.wslconfig` cap preemptively. WSL currently has no user config, and an arbitrary cap could constrain Docker's VM.

## Readiness Decision

**Not ready for a reliable full local Supabase run on the current live resource snapshot.** Docker itself has enough health for simple commands, but available host RAM is inadequate for a multi-container database stack and C: lacks the recommended image/data reserve. A very small stack might sometimes start, but that is not a defensible readiness basis, especially given the previous containerd `SIGBUS` crash.

## Exact Next Steps

1. Save work and close unused high-memory applications/windows; use Windows Storage settings to free user-approved C: space without touching Docker files.
2. Recheck available physical RAM and C: free space. Target at least 3-4 GiB available RAM before any image pull, and at least 15 GiB C: free for a conservative first local-stack attempt. Prefer upgrading to 16 GiB RAM if the available-memory target cannot be maintained.
3. Recheck Docker engine health and `docker system df`; do not change resource caps or remove cached images.
4. Once host headroom is adequate, review the Supabase CLI image list and expected disk usage before permitting pulls. Start only the unlinked local Supabase stack; do not contact the hosted project.
5. Confirm PostgreSQL health and available disk before applying any local migrations or running pgTAP. Keep business DML permissions disabled until separately approved and verified.
