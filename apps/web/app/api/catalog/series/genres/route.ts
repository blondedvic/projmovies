import type { CatalogGenre } from "@/lib/catalog-types"

export const runtime = "nodejs"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export async function GET() {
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

  const url = new URL("https://api.themoviedb.org/3/genre/tv/list")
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
      { error: `TMDb TV genre lookup failed (${response.status}).` },
      { status: 502 }
    )
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !Array.isArray(payload.genres)) {
    return Response.json(
      { error: "TMDb returned an invalid TV genre list." },
      { status: 502 }
    )
  }

  const genres: CatalogGenre[] = payload.genres.flatMap((genre) => {
    if (
      !isRecord(genre) ||
      typeof genre.id !== "number" ||
      !Number.isSafeInteger(genre.id) ||
      typeof genre.name !== "string"
    ) {
      return []
    }
    return [{ id: genre.id, name: genre.name }]
  })

  return Response.json(
    { genres },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
