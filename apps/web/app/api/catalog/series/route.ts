import type { CatalogSeries } from "@/lib/catalog-types"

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

function parseSeries(payload: unknown): {
  items: CatalogSeries[]
  total: number
  totalPages: number
} | null {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.results) ||
    typeof payload.total_results !== "number" ||
    typeof payload.total_pages !== "number"
  ) {
    return null
  }

  const items = payload.results.flatMap((item): CatalogSeries[] => {
    if (
      !isRecord(item) ||
      typeof item.id !== "number" ||
      !Number.isSafeInteger(item.id) ||
      typeof item.name !== "string"
    ) {
      return []
    }

    return [
      {
        tmdbId: item.id,
        name: item.name,
        originalName:
          typeof item.original_name === "string"
            ? item.original_name
            : item.name,
        overview: typeof item.overview === "string" ? item.overview : null,
        firstAirDate:
          typeof item.first_air_date === "string" ? item.first_air_date : null,
        genreIds: Array.isArray(item.genre_ids)
          ? item.genre_ids.filter(
              (id): id is number =>
                typeof id === "number" && Number.isSafeInteger(id)
            )
          : [],
        posterUrl: parsePosterUrl(item.poster_path),
        popularity:
          typeof item.popularity === "number" &&
          Number.isFinite(item.popularity)
            ? item.popularity
            : null,
        voteAverage:
          typeof item.vote_average === "number" &&
          Number.isFinite(item.vote_average)
            ? item.vote_average
            : null,
        voteCount:
          typeof item.vote_count === "number" &&
          Number.isFinite(item.vote_count)
            ? item.vote_count
            : null,
      },
    ]
  })

  return {
    items,
    total: payload.total_results,
    totalPages: payload.total_pages,
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const rawPage = Number(url.searchParams.get("page") ?? "1")
  const rawGenreId = url.searchParams.get("genreId")
  const genreId = rawGenreId === null ? null : Number(rawGenreId)
  if (
    !Number.isSafeInteger(rawPage) ||
    rawPage < 1 ||
    rawPage > 500 ||
    (genreId !== null && (!Number.isSafeInteger(genreId) || genreId <= 0))
  ) {
    return Response.json(
      { error: "page must be 1–500 and genreId must be a positive integer" },
      { status: 400 }
    )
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

  const tmdbUrl = new URL("https://api.themoviedb.org/3/discover/tv")
  tmdbUrl.searchParams.set("language", "en-US")
  tmdbUrl.searchParams.set("sort_by", "popularity.desc")
  tmdbUrl.searchParams.set("include_null_first_air_dates", "false")
  tmdbUrl.searchParams.set("page", String(rawPage))
  if (genreId !== null) tmdbUrl.searchParams.set("with_genres", String(genreId))

  const headers = new Headers({ Accept: "application/json" })
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`)
  } else if (apiKey) {
    tmdbUrl.searchParams.set("api_key", apiKey)
  }

  const response = await fetch(tmdbUrl, {
    headers,
    next: { revalidate: 86400 },
  })
  if (!response.ok) {
    return Response.json(
      { error: `TMDb TV catalog lookup failed (${response.status}).` },
      { status: 502 }
    )
  }

  const result = parseSeries(await response.json())
  if (!result) {
    return Response.json(
      { error: "TMDb returned an invalid TV catalog response." },
      { status: 502 }
    )
  }

  return Response.json(
    { ...result, page: rawPage },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
