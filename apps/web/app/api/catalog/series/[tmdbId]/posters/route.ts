export const runtime = "nodejs"

type PosterCandidate = {
  filePath: string
  language: string | null
  voteAverage: number
  voteCount: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function parsePosterCandidates(payload: unknown): PosterCandidate[] {
  if (!isRecord(payload) || !Array.isArray(payload.posters)) {
    throw new Error("TMDb returned an invalid poster list.")
  }

  const candidates: PosterCandidate[] = []
  for (const value of payload.posters) {
    if (!isRecord(value)) continue
    const filePath = value.file_path
    if (
      typeof filePath !== "string" ||
      !filePath.startsWith("/") ||
      filePath.startsWith("//") ||
      filePath.includes("..")
    ) {
      continue
    }

    candidates.push({
      filePath,
      language: typeof value.iso_639_1 === "string" ? value.iso_639_1 : null,
      voteAverage:
        typeof value.vote_average === "number" &&
        Number.isFinite(value.vote_average)
          ? value.vote_average
          : 0,
      voteCount:
        typeof value.vote_count === "number" &&
        Number.isFinite(value.vote_count)
          ? value.vote_count
          : 0,
    })
  }

  return candidates.sort((left, right) => {
    const languageRank = (language: string | null) =>
      language === "en" ? 0 : language === null ? 1 : 2

    return (
      languageRank(left.language) - languageRank(right.language) ||
      right.voteAverage - left.voteAverage ||
      right.voteCount - left.voteCount
    )
  })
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

  const url = new URL(`https://api.themoviedb.org/3/tv/${tmdbId}/images`)
  url.searchParams.set("include_image_language", "en,null")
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
      { error: `TMDb TV poster lookup failed (${response.status}).` },
      { status: 502 }
    )
  }

  const candidates = parsePosterCandidates(await response.json())
  const posters = [
    ...new Set(
      candidates.map(
        ({ filePath }) => `https://image.tmdb.org/t/p/w500${filePath}`
      )
    ),
  ]

  return Response.json(
    { posters },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
