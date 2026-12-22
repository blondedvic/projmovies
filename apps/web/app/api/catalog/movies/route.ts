import {
  CatalogDatabaseUnavailableError,
  getCatalogDatabase,
} from "@/lib/catalog-database"
import type { CatalogMovie, RatingSummary } from "@/lib/catalog-types"

export const runtime = "nodejs"

type MovieRow = {
  tmdb_id: number
  title: string
  original_title: string | null
  overview: string | null
  release_date: string | null
  runtime: number | null
  genres: string
  poster_path: string | null
  popularity: number | null
  vote_average: number | null
  vote_count: number | null
  full_average_rating: number | null
  full_rating_count: number | null
  small_average_rating: number | null
  small_rating_count: number | null
}

type CountRow = { total: number }
type GenreRow = { name?: string }

function parseGenres(value: string): string[] {
  const parsed: unknown = JSON.parse(value)
  if (!Array.isArray(parsed)) {
    throw new Error("Invalid genres JSON in the catalog database")
  }
  return parsed.flatMap((genre: GenreRow) =>
    typeof genre.name === "string" ? [genre.name] : []
  )
}

function ratingSummary(
  averageRating: number | null,
  ratingCount: number | null
): RatingSummary | null {
  if (averageRating === null || ratingCount === null) return null
  return { averageRating, ratingCount }
}

function toCatalogMovie(row: MovieRow): CatalogMovie {
  return {
    tmdbId: row.tmdb_id,
    title: row.title,
    originalTitle: row.original_title,
    overview: row.overview,
    releaseDate: row.release_date,
    runtime: row.runtime,
    genres: parseGenres(row.genres),
    posterUrl: row.poster_path
      ? `https://image.tmdb.org/t/p/w500${row.poster_path}`
      : null,
    popularity: row.popularity,
    voteAverage: row.vote_average,
    voteCount: row.vote_count,
    ratings: {
      full: ratingSummary(row.full_average_rating, row.full_rating_count),
      small: ratingSummary(row.small_average_rating, row.small_rating_count),
    },
  }
}

function ftsQuery(value: string): string {
  return (value.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((term) => `"${term.replaceAll('"', '""')}"*`)
    .join(" AND ")
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const query = url.searchParams.get("q")?.trim() ?? ""
  const genre = url.searchParams.get("genre")?.trim() ?? ""
  const limitValue = Number(url.searchParams.get("limit") ?? "24")
  const offsetValue = Number(url.searchParams.get("offset") ?? "0")

  if (
    !Number.isInteger(limitValue) ||
    limitValue < 1 ||
    limitValue > 100 ||
    !Number.isInteger(offsetValue) ||
    offsetValue < 0
  ) {
    return Response.json(
      {
        error: "limit must be 1–100 and offset must be a non-negative integer",
      },
      { status: 400 }
    )
  }

  try {
    const database = getCatalogDatabase()
    const search = ftsQuery(query)
    const filters: string[] = []
    const parameters: string[] = []
    if (search) {
      filters.push(
        "m.tmdb_id IN (SELECT CAST(tmdb_id AS INTEGER) FROM movie_search WHERE movie_search MATCH ?)"
      )
      parameters.push(search)
    }
    if (genre) {
      filters.push(
        "EXISTS (SELECT 1 FROM json_each(m.genres) AS genre WHERE json_extract(genre.value, '$.name') = ?)"
      )
      parameters.push(genre)
    }
    const where = filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : ""
    const countResult = await database
      .prepare(`SELECT COUNT(*) AS total FROM movies AS m ${where}`)
      .bind(...parameters)
      .first<CountRow>()
    if (!countResult) throw new Error("Movie catalog count query returned no result.")

    const rowsResult = await database
      .prepare(
        `
        SELECT m.tmdb_id, m.title, m.original_title, m.overview,
               m.release_date, m.runtime, m.genres, m.poster_path,
               m.popularity, m.vote_average, m.vote_count,
               full.average_rating AS full_average_rating,
               full.rating_count AS full_rating_count,
               small.average_rating AS small_average_rating,
               small.rating_count AS small_rating_count
        FROM movies AS m
        LEFT JOIN ratings_summary AS full
          ON full.tmdb_id = m.tmdb_id AND full.source = 'full'
        LEFT JOIN ratings_summary AS small
          ON small.tmdb_id = m.tmdb_id AND small.source = 'small'
        ${where}
        ORDER BY m.popularity DESC, m.vote_count DESC, m.tmdb_id
        LIMIT ? OFFSET ?
        `
      )
      .bind(...parameters, limitValue, offsetValue)
      .all<MovieRow>()

    return Response.json(
      {
        items: rowsResult.results.map(toCatalogMovie),
        total: countResult.total,
        limit: limitValue,
        offset: offsetValue,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    if (error instanceof CatalogDatabaseUnavailableError) {
      return Response.json({ error: error.message }, { status: 503 })
    }
    throw error
  }
}
