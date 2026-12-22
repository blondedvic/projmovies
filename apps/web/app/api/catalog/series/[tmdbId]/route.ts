import type { CatalogSeriesDetails } from "@/lib/catalog-types"

export const runtime = "nodejs"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function parsePosterUrl(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("..")
  ) {
    return null
  }
  return `https://image.tmdb.org/t/p/w500${value}`
}

function parseNames(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) =>
    isRecord(item) && typeof item.name === "string" ? [item.name] : []
  )
}

function parseNumbers(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is number =>
      typeof item === "number" && Number.isSafeInteger(item) && item > 0
  )
}

function parseOptionalCount(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null
}

function parseOptionalRating(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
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

  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN?.trim()
  const apiKey = process.env.TMDB_API_KEY?.trim()
  if (!accessToken && !apiKey) {
    return Response.json(
      {
        error:
          "TMDb credentials are missing. Set TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY.",
      },
      { status: 503 }
    )
  }

  const url = new URL(`https://api.themoviedb.org/3/tv/${tmdbId}`)
  url.searchParams.set("language", "en-US")
  const headers = new Headers({ Accept: "application/json" })
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`)
  } else if (apiKey) {
    url.searchParams.set("api_key", apiKey)
  }

  const response = await fetch(url, {
    headers,
    next: { revalidate: 86400 },
  })
  if (!response.ok) {
    return Response.json(
      { error: `TMDb TV details lookup failed (${response.status}).` },
      { status: response.status === 404 ? 404 : 502 }
    )
  }

  const payload: unknown = await response.json()
  if (
    !isRecord(payload) ||
    payload.id !== tmdbId ||
    typeof payload.name !== "string"
  ) {
    return Response.json(
      { error: "TMDb returned invalid TV details." },
      { status: 502 }
    )
  }

  const details: CatalogSeriesDetails = {
    tmdbId,
    name: payload.name,
    originalName:
      typeof payload.original_name === "string"
        ? payload.original_name
        : payload.name,
    overview: typeof payload.overview === "string" ? payload.overview : null,
    firstAirDate:
      typeof payload.first_air_date === "string"
        ? payload.first_air_date
        : null,
    posterUrl: parsePosterUrl(payload.poster_path),
    popularity: parseOptionalRating(payload.popularity),
    voteAverage: parseOptionalRating(payload.vote_average),
    voteCount: parseOptionalCount(payload.vote_count),
    genres: parseNames(payload.genres),
    status: typeof payload.status === "string" ? payload.status : null,
    numberOfSeasons: parseOptionalCount(payload.number_of_seasons),
    numberOfEpisodes: parseOptionalCount(payload.number_of_episodes),
    episodeRunTime: parseNumbers(payload.episode_run_time),
    createdBy: parseNames(payload.created_by),
  }

  return Response.json(details, {
    headers: { "Cache-Control": "public, max-age=3600" },
  })
}
