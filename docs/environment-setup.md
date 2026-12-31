# Local environment setup

Install the project's dependencies with `npm install` and run `npm run dev` from the `clientflow` folder. Open the URL printed by Next.js. For a production build, use `npm run build` followed by `npm start`.

## Local data path

`CLIENTFLOW_DATA_FILE` is optional. When unset or empty, the app uses `data/workspace.json` relative to the working directory. The example file contains an empty placeholder. Keep the working directory consistent when starting the app.

## Supabase account access

Supabase credentials enable account creation, sign-in and password recovery. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` as described in [supabase-setup.md](supabase-setup.md). With these variables configured, application pages require sign-in and business APIs fail closed until tenant-scoped hosted storage is ready. To use the local JSON demo in development, leave the Supabase variables unset. Production requires Supabase configuration for protected routes.

## Checks and preparation

Run `npm run lint` for the TypeScript check, `npm run lint:eslint` for ESLint, and `npm test` for the Node test suite. The migration-preparation scripts and tests use Node's TypeScript type stripping, requiring Node.js 22.18 or newer.

See [data-migration-guide.md](data-migration-guide.md) for the offline snapshot command. Supabase credentials are not required for local checks.
