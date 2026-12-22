"use client"

import { useEffect, useState } from "react"

export type VidlinkPlayerProps = {
  mediaType: "movie" | "tv"
  tmdbId: number
  season?: number
  episode?: number
  autoplay?: boolean
}

export function VidlinkPlayer({
  mediaType,
  tmdbId,
  season,
  episode,
  autoplay = true,
}: VidlinkPlayerProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [provider, setProvider] = useState<
    "trailer" | "vidlink" | "vidking"
  >("trailer")
  const [trailerKey, setTrailerKey] = useState<string | null>(null)
  const [trailerLoading, setTrailerLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    setTrailerLoading(true)
    setTrailerKey(null)

    fetch(
      `/api/catalog/videos/${mediaType}/${tmdbId}`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const payload: unknown = await response.json()
        if (
          !response.ok ||
          typeof payload !== "object" ||
          payload === null ||
          !("key" in payload)
        ) {
          return null
        }
        return typeof payload.key === "string" ? payload.key : null
      })
      .then((key) => {
        if (controller.signal.aborted) return
        setTrailerKey(key)
        setTrailerLoading(false)
        if (!key) setProvider("vidlink")
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setTrailerKey(null)
        setTrailerLoading(false)
        setProvider("vidlink")
      })

    return () => controller.abort()
  }, [mediaType, tmdbId])

  const validationError =
    !Number.isSafeInteger(tmdbId) || tmdbId < 1
      ? "A valid TMDb ID is required."
      : mediaType === "tv" &&
          (season === undefined ||
            episode === undefined ||
            !Number.isSafeInteger(season) ||
            !Number.isSafeInteger(episode) ||
            season < 0 ||
            episode < 1)
        ? "A valid season and episode are required for TV series."
        : null

  if (validationError) {
    return (
      <section className="projmovie-vidlink-player">
        <p className="projmovie-vidlink-player__error" role="alert">
          {validationError}
        </p>
        <p className="projmovie-vidlink-player__disclaimer">
          Video source is provided by a third party. Ads or pop-ups may appear.
        </p>
      </section>
    )
  }

  let src: string

  if (provider === "trailer" && trailerKey) {
    src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailerKey)}?autoplay=${autoplay ? 1 : 0}&rel=0`
  } else if (provider === "vidlink") {
    const url =
      mediaType === "movie"
        ? new URL(`/movie/${tmdbId}`, "https://vidlink.pro")
        : new URL(`/tv/${tmdbId}/${season}/${episode}`, "https://vidlink.pro")
    if (autoplay) url.searchParams.set("autoplay", "true")
    url.searchParams.set("title", "false")
    src = url.toString()
  } else if (provider === "vidking") {
    src =
      mediaType === "movie"
        ? `https://www.vidking.net/embed/movie/${tmdbId}?color=70a7ff&autoplay=${autoplay}`
        : `https://www.vidking.net/embed/tv/${tmdbId}/${season}/${episode}?color=70a7ff&autoplay=${autoplay}`
  } else {
    src = ""
  }

  function changeProvider(
    nextProvider: "trailer" | "vidlink" | "vidking"
  ) {
    setLoadedUrl(null)
    setProvider(nextProvider)
  }

  return (
    <section className="projmovie-vidlink-player">
      <div className="projmovie-vidlink-player__sources" aria-label="Video sources">
        <span>Source</span>
        <button
          aria-pressed={provider === "trailer"}
          onClick={() => {
            if (trailerKey) changeProvider("trailer")
          }}
          type="button"
          disabled={!trailerKey}
          title="Official trailer"
        >
          1
        </button>
        <button
          aria-pressed={provider === "vidlink"}
          onClick={() => changeProvider("vidlink")}
          type="button"
          title="Source 1"
        >
          2
        </button>
        <button
          aria-pressed={provider === "vidking"}
          onClick={() => changeProvider("vidking")}
          type="button"
          title="Source 2"
        >
          3
        </button>
      </div>
      <div className="projmovie-vidlink-player__frame">
        {(!src || loadedUrl !== src) && (
          <div className="projmovie-vidlink-player__loading" role="status">
            <span
              className="projmovie-vidlink-player__spinner"
              aria-hidden="true"
            />
            {trailerLoading ? "Loading official trailer…" : "Loading video…"}
          </div>
        )}
        {src && (
          <iframe
            key={src}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            frameBorder={0}
            height="100%"
            onLoad={() => setLoadedUrl(src)}
            src={src}
            title={
              provider === "trailer"
                ? "Official video trailer"
                : mediaType === "movie"
                  ? "Movie player"
                  : "TV episode player"
            }
            width="100%"
          />
        )}
      </div>
      <p className="projmovie-vidlink-player__disclaimer">
        Video source is provided by a third party. Ads or pop-ups may appear.
      </p>
    </section>
  )
}
