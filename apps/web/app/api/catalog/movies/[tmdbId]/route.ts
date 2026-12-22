import {
  CatalogDatabaseUnavailableError,
  getCatalogDatabase,
} from "@/lib/catalog-database"
import type {
  CatalogMovieDetails,
  CatalogObject,
  RatingSummary,
} from "@/lib/catalog-types"

export const runtime = "nodejs"

type MovieRow = {
  tmdb_id: number
  adult: number | null
  belongs_to_collection: string | null
  budget: number | null
  genres: string
  homepage: string | null
  imdb_id: string | null
  original_language: string | null
  original_title: string | null
  overview: string | null
  popularity: number | null
  poster_path: string | null
  production_companies: string
  production_countries: string
  release_date: string | null
  revenue: number | null
  runtime: number | null
  spoken_languages: string
  status: string | null
  tagline: string | null
  title: string
  video: number | null
  vote_average: number | null
  vote_count: number | null
}

type CreditsRow = { cast_json: string; crew_json: string }
type KeywordsRow = { keywords_json: string }
type LinkRow = { movie_id: number; imdb_id: string | null }
type RatingRow = {
  source: string
  average_rating: number
  rating_count: number
}

function parseObject(value: string | null): CatalogObject | null {
  if (value === null) return null
  const parsed: unknown = JSON.parse(value)
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Invalid object JSON in the catalog database")
  }
  return parsed as CatalogObject
}

function parseArray(value: string): CatalogObject[] {
  const parsed: unknown = JSON.parse(value)
  if (!Array.isArray(parsed)) {
    throw new Error("Invalid array JSON in the catalog database")
  }
  return parsed as CatalogObject[]
}

function parseGenres(value: string): string[] {
  return parseArray(value).flatMap((genre) =>
    typeof genre.name === "string" ? [genre.name] : []
  )
}

function parseRatings(rows: RatingRow[]): {
  full: RatingSummary | null
  small: RatingSummary | null
} {
  const summaries = {
    full: null as RatingSummary | null,
    small: null as RatingSummary | null,
  }
  for (const row of rows) {
    if (row.source === "full" || row.source === "small") {
      summaries[row.source] = {
        averageRating: row.average_rating,
        ratingCount: row.rating_count,
      }
    }
  }
  return summaries
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tmdbId: string }> }
) {
  const { tmdbId: rawId } = await params
  const tmdbId = Number(rawId)
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
    return Response.json({ error: "Invalid TMDb ID" }, { status: 400 })
  }

  try {
    const database = getCatalogDatabase()
    const row = await database
      .prepare("SELECT * FROM movies WHERE tmdb_id = ?")
      .bind(tmdbId)
      .first<MovieRow>()
    if (!row) {
      return Response.json({ error: "Movie not found" }, { status: 404 })
    }

    const [credits, keywords, linksResult, ratingsResult] = await Promise.all([
      database
        .prepare("SELECT cast_json, crew_json FROM credits WHERE tmdb_id = ?")
        .bind(tmdbId)
        .first<CreditsRow>(),
      database
        .prepare("SELECT keywords_json FROM keywords WHERE tmdb_id = ?")
        .bind(tmdbId)
        .first<KeywordsRow>(),
      database
        .prepare(
          "SELECT movie_id, imdb_id FROM links WHERE tmdb_id = ? ORDER BY movie_id"
        )
        .bind(tmdbId)
        .all<LinkRow>(),
      database
        .prepare(
          "SELECT source, average_rating, rating_count FROM ratings_summary WHERE tmdb_id = ?"
        )
        .bind(tmdbId)
        .all<RatingRow>(),
    ])

    const details: CatalogMovieDetails = {
      movie: {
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
        ratings: parseRatings(ratingsResult.results),
        adult: row.adult === null ? null : row.adult === 1,
        belongsToCollection: parseObject(row.belongs_to_collection),
        budget: row.budget,
        homepage: row.homepage,
        imdbId: row.imdb_id,
        originalLanguage: row.original_language,
        productionCompanies: parseArray(row.production_companies),
        productionCountries: parseArray(row.production_countries),
        spokenLanguages: parseArray(row.spoken_languages),
        status: row.status,
        tagline: row.tagline,
        revenue: row.revenue,
        video: row.video === null ? null : row.video === 1,
      },
      credits: {
        cast: parseArray(credits?.cast_json ?? "[]"),
        crew: parseArray(credits?.crew_json ?? "[]"),
      },
      keywords: parseArray(keywords?.keywords_json ?? "[]"),
      links: linksResult.results.map((link) => ({
        movieId: link.movie_id,
        imdbId: link.imdb_id,
      })),
    }

    return Response.json(details, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    if (error instanceof CatalogDatabaseUnavailableError) {
      return Response.json({ error: error.message }, { status: 503 })
    }
    throw error
  }
}
