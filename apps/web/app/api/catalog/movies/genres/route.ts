import {
  CatalogDatabaseUnavailableError,
  getCatalogDatabase,
} from "@/lib/catalog-database"

export const runtime = "nodejs"

type GenreRow = { name: string }

export async function GET() {
  try {
    const result = await getCatalogDatabase()
      .prepare(
        `
        SELECT json_extract(genre.value, '$.name') AS name
        FROM movies AS m, json_each(m.genres) AS genre
        WHERE json_extract(genre.value, '$.name') IS NOT NULL
        GROUP BY name
        ORDER BY name
        `
      )
      .all<GenreRow>()

    return Response.json(
      { genres: result.results.map(({ name }) => name) },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    )
  } catch (error) {
    if (error instanceof CatalogDatabaseUnavailableError) {
      return Response.json({ error: error.message }, { status: 503 })
    }
    throw error
  }
}
