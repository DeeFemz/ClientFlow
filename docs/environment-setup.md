# Local environment setup

Install the project's dependencies with `npm install` and run `npm run dev` from the `clientflow` folder. Open the URL printed by Next.js. For a production build, use `npm run build` followed by `npm start`.

## Local data path

`CLIENTFLOW_DATA_FILE` is optional. When unset or empty, the app uses `data/workspace.json` relative to the working directory. The example file contains an empty placeholder. Keep the working directory consistent when starting the app.

## Checks and preparation

Run `npm run lint` for the existing TypeScript check and `npm test` for the Node test suite. The migration-preparation scripts and tests use Node's TypeScript type stripping, requiring Node.js 22.18 or newer.

See [data-migration-guide.md](data-migration-guide.md) for the offline snapshot command. The application has no hosted database configuration or connection in this phase. No external credentials are required for the local checks.

