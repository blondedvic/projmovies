export const runtime = "nodejs"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ mediaType: string; tmdbId: string }> }
) {
  const { mediaType, tmdbId: rawId } = await params
  const tmdbId = Number(rawId)
  if (
    (mediaType !== "movie" && mediaType !== "tv") ||
    !Number.isSafeInteger(tmdbId) ||
    tmdbId <= 0
  ) {
    return Response.json({ error: "Invalid media request" }, { status: 400 })
  }

  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN?.trim()
  const apiKey = process.env.TMDB_API_KEY?.trim()
  if (!accessToken && !apiKey) {
    return Response.json(
      { error: "TMDb credentials are missing." },
      { status: 503 }
    )
  }

  const collection = mediaType === "movie" ? "movie" : "tv"
  const url = new URL(
    `https://api.themoviedb.org/3/${collection}/${tmdbId}/videos`
  )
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
      { error: `TMDb video lookup failed (${response.status}).` },
      { status: response.status === 404 ? 404 : 502 }
    )
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !Array.isArray(payload.results)) {
    return Response.json({ error: "TMDb returned invalid video data." }, {
      status: 502,
    })
  }

  const videos = payload.results.filter(
    (video): video is Record<string, unknown> => isRecord(video)
  )
  const officialTrailer = videos.find(
    (video) =>
      video.site === "YouTube" &&
      video.type === "Trailer" &&
      typeof video.key === "string" &&
      video.official === true
  )
  const trailer =
    officialTrailer ??
    videos.find(
      (video) =>
        video.site === "YouTube" &&
        (video.type === "Trailer" || video.type === "Teaser") &&
        typeof video.key === "string"
    )

  return Response.json(
    {
      key: typeof trailer?.key === "string" ? trailer.key : null,
    },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
