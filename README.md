# shadcn/ui monorepo template

This is a Next.js monorepo template with shadcn/ui.

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button"
```

## Vidlink player

The reusable React component at `apps/web/components/vidlink-player.tsx` embeds
Vidlink in a responsive iframe. It defaults to autoplay and always hides the
player title.

```tsx
import { VidlinkPlayer } from "@/components/vidlink-player"

export function PlayerExamples() {
  return (
    <>
      <VidlinkPlayer mediaType="movie" tmdbId={550} />
      <VidlinkPlayer
        mediaType="tv"
        tmdbId={1399}
        season={1}
        episode={1}
        autoplay={false}
      />
    </>
  )
}
```

Replace the example IDs with the relevant TMDb IDs. TV playback requires both
`season` and `episode`. Movie and series posters link to information pages;
their poster play button opens the player on that page. TV detail pages let
viewers choose a season and episode before playing.

## Local movie catalog

Import the MovieLens/TMDb CSV files into the local SQLite catalog:

```bash
npm run catalog:import --workspace web -- \
  --movies /path/to/movies_metadata.csv \
  --credits /path/to/credits.csv \
  --keywords /path/to/keywords.csv \
  --ratings /path/to/ratings.csv \
  --ratings-small /path/to/ratings_small.csv \
  --links /path/to/links.csv \
  --links-small /path/to/links_small.csv
```

The database is written to `apps/web/.data/projmovie.sqlite` and is excluded
from version control. `--links-small` is optional and supplements the main
MovieLens link map for ratings from the small dataset. Add `--replace` to rebuild
an existing catalog. The app searches the catalog at `/api/catalog/movies`; each
movie's full metadata is available at `/api/catalog/movies/{tmdbId}`.

Poster refresh uses `TMDB_READ_ACCESS_TOKEN` (preferred) or `TMDB_API_KEY` from
`apps/web/.env.local`. These credentials are used only by the server; restart the
web app after changing them.

## Cloudflare Workers deployment

The Next.js app uses the OpenNext Cloudflare adapter and D1 for its catalog at
runtime. The local SQLite database remains the CSV import/source format; it is
exported as SQL for D1. The raw MovieLens ratings tables are not copied because
the app only reads the precomputed rating summaries.

1. Import the source CSVs using the `catalog:import` command above.
2. Authenticate with `npx wrangler login` if needed, then create a D1 database
   from `apps/web`:

   ```bash
   npx wrangler d1 create projmovie-catalog
   ```

   Copy the returned UUID into `database_id` in
   `apps/web/wrangler.jsonc`, replacing the all-zero placeholder.
3. Generate binding types and create/import the local D1 catalog:

   ```bash
   npm run cf-typegen --workspace web
   npm run catalog:d1:migrate:local --workspace web
   npm run catalog:d1:import:local --workspace web
   ```

   To serve the app locally, run `npm run dev --workspace web`.
4. Apply the schema and import the catalog into the remote D1 database:

   ```bash
   npm run catalog:d1:migrate:remote --workspace web
   npm run catalog:d1:import:remote --workspace web
   ```

5. Add the TMDb credential as a Worker secret without putting it in source
   control, then build and deploy:

   ```bash
   cd apps/web
   npx wrangler secret put TMDB_READ_ACCESS_TOKEN
   cd ../..
   npm run deploy --workspace web
   ```

`npm run preview --workspace web` builds the Worker and previews it locally.
For preview to load the app's local Next.js environment, create the
gitignored `apps/web/.dev.vars` file with `NEXTJS_ENV=development`; add a TMDb
credential there if poster refresh should work in the Worker preview. The
deployment uses Next.js route handlers and does not use the Vite SPA
`dist`/fallback configuration.
