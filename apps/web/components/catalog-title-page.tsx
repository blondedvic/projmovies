"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Play } from "lucide-react"

import { CatalogPosterImage } from "@/components/catalog-poster-image"
import { VidlinkPlayer } from "@/components/vidlink-player"
import type {
  CatalogMovieDetails,
  CatalogSeriesDetails,
} from "@/lib/catalog-types"

type MediaType = "movie" | "series"
type TitleDetails = CatalogMovieDetails | CatalogSeriesDetails

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isMovieDetails(value: unknown): value is CatalogMovieDetails {
  return (
    isRecord(value) &&
    isRecord(value.movie) &&
    typeof value.movie.tmdbId === "number" &&
    typeof value.movie.title === "string"
  )
}

function isSeriesDetails(value: unknown): value is CatalogSeriesDetails {
  return (
    isRecord(value) &&
    typeof value.tmdbId === "number" &&
    typeof value.name === "string" &&
    Array.isArray(value.genres)
  )
}

export function CatalogTitlePage({
  mediaType,
  tmdbId,
}: {
  mediaType: MediaType
  tmdbId: number
}) {
  const [details, setDetails] = useState<TitleDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showPlayer, setShowPlayer] = useState(false)
  const [season, setSeason] = useState(1)
  const [episode, setEpisode] = useState(1)
  const playerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setDetails(null)
    setLoading(true)
    setError(null)
    setShowPlayer(false)
    setSeason(1)
    setEpisode(1)

    async function loadDetails() {
      try {
        const collection = mediaType === "movie" ? "movies" : "series"
        const response = await fetch(
          `/api/catalog/${collection}/${tmdbId}`,
          { signal: controller.signal }
        )
        const payload: unknown = await response.json()
        if (!response.ok) {
          const message =
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : `Title details request failed (${response.status}).`
          throw new Error(message)
        }

        if (mediaType === "movie") {
          if (!isMovieDetails(payload)) {
            throw new Error("The catalog returned invalid movie details.")
          }
          if (active) setDetails(payload)
        } else {
          if (!isSeriesDetails(payload)) {
            throw new Error("The catalog returned invalid series details.")
          }
          if (active) setDetails(payload)
        }
      } catch (requestError) {
        if (!active || controller.signal.aborted) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load title details."
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadDetails()
    return () => {
      active = false
      controller.abort()
    }
  }, [mediaType, tmdbId])

  useEffect(() => {
    if (showPlayer) scrollToPlayer()
  }, [showPlayer])

  function scrollToPlayer() {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "auto"
      : "smooth"
    playerRef.current?.scrollIntoView({ behavior, block: "center" })
  }

  const movie = details && "movie" in details ? details.movie : null
  const series = details && "name" in details ? details : null
  const title = movie?.title ?? series?.name
  const posterUrl = movie?.posterUrl ?? series?.posterUrl ?? null
  const overview = movie?.overview ?? series?.overview
  const genres = movie?.genres ?? series?.genres ?? []
  const releaseDate = movie?.releaseDate ?? series?.firstAirDate
  const voteAverage = movie?.voteAverage ?? series?.voteAverage
  const playerMediaType = mediaType === "movie" ? "movie" : "tv"
  const pageTitle = mediaType === "movie" ? "Movie" : "TV series"

  return (
    <div className="projmovie">
      <header className="projmovie-topbar">
        <Link className="projmovie-brand" href="/" aria-label="Projmovie home">
          proj<span>movie</span>
        </Link>
        <nav className="projmovie-nav" aria-label="Main navigation">
          <Link href="/">Home</Link>
          <Link href="/movies">Movies</Link>
          <Link href="/series">Series</Link>
        </nav>
      </header>

      <main className="projmovie-title-main">
        <Link
          className="projmovie-title-back"
          href={mediaType === "movie" ? "/movies" : "/series"}
        >
          Back to {mediaType === "movie" ? "movies" : "series"}
        </Link>

        {loading && (
          <p className="projmovie-catalog-status" role="status">
            Loading {pageTitle.toLowerCase()} details…
          </p>
        )}
        {error && (
          <p className="projmovie-catalog-status" role="alert">
            {error}
          </p>
        )}

        {title && (
          <>
            <section className="projmovie-title-details">
              <div className="projmovie-title-poster">
                <div className="projmovie-title-poster__frame">
                  <div
                    className="projmovie-catalog-poster-placeholder"
                    aria-hidden="true"
                  >
                    {title}
                  </div>
                  <CatalogPosterImage
                    alt={`Poster for ${title}`}
                    className="projmovie-title-poster__image"
                    mediaType={mediaType}
                    movieId={tmdbId}
                    sizes="(max-width: 760px) 70vw, 360px"
                    source={posterUrl}
                  />
                  <button
                    aria-label={
                      showPlayer
                        ? `Go to player for ${title}`
                        : `Play ${title}`
                    }
                    className="projmovie-title-play-button"
                    onClick={() => {
                      if (showPlayer) {
                        scrollToPlayer()
                      } else {
                        setShowPlayer(true)
                      }
                    }}
                    type="button"
                  >
                    <Play aria-hidden="true" fill="currentColor" />
                    {showPlayer ? "Go to player" : "Play"}
                  </button>
                </div>
              </div>

              <div className="projmovie-title-content">
                <p className="projmovie-eyebrow">{pageTitle} details</p>
                <h1>{title}</h1>
                {releaseDate && (
                  <p className="projmovie-title-subtitle">
                    {releaseDate.slice(0, 4)}
                    {voteAverage !== null &&
                      voteAverage !== undefined &&
                      ` · TMDb ${voteAverage.toFixed(1)} / 10`}
                  </p>
                )}
                {genres.length > 0 && (
                  <p className="projmovie-title-genres">
                    {genres.join(" · ")}
                  </p>
                )}
                {overview && (
                  <p className="projmovie-title-overview">{overview}</p>
                )}
                <dl className="projmovie-title-facts">
                  <div>
                    <dt>TMDb ID</dt>
                    <dd>{tmdbId}</dd>
                  </div>
                  {movie?.originalTitle && (
                    <div>
                      <dt>Original title</dt>
                      <dd>{movie.originalTitle}</dd>
                    </div>
                  )}
                  {movie?.runtime !== null && movie?.runtime !== undefined && (
                    <div>
                      <dt>Runtime</dt>
                      <dd>{Math.round(movie.runtime)} min</dd>
                    </div>
                  )}
                  {series?.status && (
                    <div>
                      <dt>Status</dt>
                      <dd>{series.status}</dd>
                    </div>
                  )}
                  {series?.numberOfSeasons !== null &&
                    series?.numberOfSeasons !== undefined && (
                      <div>
                        <dt>Seasons</dt>
                        <dd>{series.numberOfSeasons}</dd>
                      </div>
                    )}
                  {series?.numberOfEpisodes !== null &&
                    series?.numberOfEpisodes !== undefined && (
                      <div>
                        <dt>Episodes</dt>
                        <dd>{series.numberOfEpisodes}</dd>
                      </div>
                    )}
                </dl>
                {series && (
                  <div className="projmovie-episode-selectors">
                    <label>
                      Season
                      <input
                        min={0}
                        onChange={(event) =>
                          setSeason(
                            Math.max(
                              0,
                              Math.floor(Number(event.target.value) || 0)
                            )
                          )
                        }
                        step={1}
                        type="number"
                        value={season}
                      />
                    </label>
                    <label>
                      Episode
                      <input
                        min={1}
                        onChange={(event) =>
                          setEpisode(
                            Math.max(
                              1,
                              Math.floor(Number(event.target.value) || 1)
                            )
                          )
                        }
                        step={1}
                        type="number"
                        value={episode}
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>

            {showPlayer && (
              <section
                ref={playerRef}
                aria-labelledby="title-player-heading"
                className="projmovie-title-player"
              >
                <div className="projmovie-title-player__heading">
                  <h2 id="title-player-heading">Now playing: {title}</h2>
                  <button
                    className="projmovie-title-player__close"
                    onClick={() => setShowPlayer(false)}
                    type="button"
                  >
                    Close player
                  </button>
                </div>
                <VidlinkPlayer
                  autoplay
                  episode={mediaType === "series" ? episode : undefined}
                  mediaType={playerMediaType}
                  season={mediaType === "series" ? season : undefined}
                  tmdbId={tmdbId}
                />
              </section>
            )}
          </>
        )}
      </main>

      <footer className="projmovie-footer">
        Projmovie · Great stories, one frame at a time.
      </footer>
    </div>
  )
}
