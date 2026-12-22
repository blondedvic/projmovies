"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Info, Play, Search } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { HlsJsVideo } from "@videojs/react/media/hlsjs-video"
import { VideoPlayer } from "@videojs/react/video"

import { CatalogPosterImage } from "@/components/catalog-poster-image"
import { VidlinkPlayer } from "@/components/vidlink-player"
import { VideoSkin } from "@/components/videojs/video/skin"
import type {
  CatalogMovie,
  CatalogMovieDetails,
  CatalogObject,
  CatalogSeries,
} from "@/lib/catalog-types"

const demoMuxStreamUrl =
  "https://stream.mux.com/BV3YZtogl89mg9VcNBhhnHm02Y34zI1nlMuMQfAbl3dM.m3u8"

function photoUrl(id: string, portrait = false) {
  const dimensions = portrait ? "w=640&h=960" : "w=960&h=640"
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&${dimensions}&q=85`
}

function Shelf({
  id,
  title,
  poster = false,
  compact = false,
  browseHref,
  children,
}: {
  id: string
  title: string
  poster?: boolean
  compact?: boolean
  browseHref?: string
  children: ReactNode
}) {
  const rowRef = useRef<HTMLDivElement>(null)

  function scroll(direction: -1 | 1) {
    rowRef.current?.scrollBy({ left: direction * 440, behavior: "smooth" })
  }

  return (
    <section
      className={`projmovie-shelf${compact ? "projmovie-shelf--compact" : ""}`}
      id={id}
      aria-labelledby={`${id}-heading`}
    >
      <div className="projmovie-shelf__heading">
        <h2 id={`${id}-heading`}>{title}</h2>
        {browseHref && (
          <a className="projmovie-shelf__browse" href={browseHref}>
            Browse all
          </a>
        )}
        <div className="projmovie-shelf__controls">
          <Button
            aria-label={`Scroll ${title.toLowerCase()} left`}
            className="projmovie-icon-button"
            onPress={() => scroll(-1)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            aria-label={`Scroll ${title.toLowerCase()} right`}
            className="projmovie-icon-button"
            onPress={() => scroll(1)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div
        ref={rowRef}
        className={
          poster
            ? "projmovie-shelf__row projmovie-shelf__row--posters"
            : "projmovie-shelf__row"
        }
        aria-label={`${title} titles${compact ? " carousel" : ""}`}
        tabIndex={compact ? 0 : undefined}
      >
        {children}
      </div>
    </section>
  )
}

function CatalogPosterCard({
  movie,
  onDetails,
}: {
  movie: CatalogMovie
  onDetails: (tmdbId: number) => void
}) {
  return (
    <Card className="projmovie-poster-card projmovie-catalog-card">
      <div className="projmovie-poster-card__art">
        <div
          className="projmovie-catalog-poster-placeholder"
          aria-hidden="true"
        >
          {movie.title}
        </div>
        <Link
          aria-label={`View information for ${movie.title}`}
          className="projmovie-poster-card__link"
          href={`/movies/${movie.tmdbId}`}
        >
          <CatalogPosterImage
            key={movie.tmdbId}
            alt=""
            className="projmovie-poster-card__image"
            movieId={movie.tmdbId}
            sizes="(max-width: 480px) 30vw, (max-width: 760px) 22vw, 128px"
            source={movie.posterUrl}
          />
          <h3 className="projmovie-poster-card__title">{movie.title}</h3>
        </Link>
        <Button
          aria-label={`View details for ${movie.title}`}
          className="projmovie-details-button"
          onPress={() => onDetails(movie.tmdbId)}
          size="icon"
          type="button"
          variant="secondary"
        >
          <Info aria-hidden="true" />
        </Button>
      </div>
      <CardContent className="projmovie-poster-card__meta">
        <span>
          {movie.genres.slice(0, 2).join(" · ") || "Genre unavailable"}
        </span>
        <span className="projmovie-catalog-card__year">
          {movie.releaseDate?.slice(0, 4) ?? "Year unknown"}
          {movie.voteAverage !== null &&
            ` · TMDb ${movie.voteAverage.toFixed(1)}`}
        </span>
      </CardContent>
    </Card>
  )
}

function SeriesPosterCard({ series }: { series: CatalogSeries }) {
  return (
    <Card className="projmovie-poster-card projmovie-catalog-card">
      <div className="projmovie-poster-card__art">
        <div
          className="projmovie-catalog-poster-placeholder"
          aria-hidden="true"
        >
          {series.name}
        </div>
        <Link
          aria-label={`View information for ${series.name}`}
          className="projmovie-poster-card__link"
          href={`/series/${series.tmdbId}`}
        >
          <CatalogPosterImage
            alt=""
            className="projmovie-poster-card__image"
            mediaType="series"
            movieId={series.tmdbId}
            sizes="(max-width: 480px) 30vw, (max-width: 760px) 22vw, 128px"
            source={series.posterUrl}
          />
          <h3 className="projmovie-poster-card__title">{series.name}</h3>
        </Link>
      </div>
      <CardContent className="projmovie-poster-card__meta">
        <span className="projmovie-catalog-card__year">
          {series.firstAirDate?.slice(0, 4) ?? "Year unknown"}
          {series.voteAverage !== null &&
            ` · TMDb ${series.voteAverage.toFixed(1)}`}
        </span>
      </CardContent>
    </Card>
  )
}

function useCatalogMovies(query: string) {
  const [movies, setMovies] = useState<CatalogMovie[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)
    setMovies([])
    const timer = window.setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({ limit: "18" })
          if (query) params.set("q", query)
          const response = await fetch(`/api/catalog/movies?${params}`, {
            signal: controller.signal,
          })
          const result = (await response.json()) as {
            error?: string
            items?: CatalogMovie[]
          }
          if (!response.ok) {
            throw new Error(
              result.error ?? `Catalog request failed (${response.status})`
            )
          }
          if (!Array.isArray(result.items)) {
            throw new Error("The catalog returned an invalid movie list.")
          }
          if (!active) return
          setMovies(result.items)
        } catch (requestError) {
          if (!active || controller.signal.aborted) return
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the movie catalog."
          )
          setMovies([])
        } finally {
          if (active) setLoading(false)
        }
      },
      query ? 180 : 0
    )

    return () => {
      active = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  return { movies, loading, error }
}

function useCatalogSearch(query: string, offset: number, enabled: boolean) {
  const [movies, setMovies] = useState<CatalogMovie[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !query) {
      setMovies([])
      setTotal(0)
      setLoading(false)
      setLoadingMore(false)
      setError(null)
      return
    }

    const controller = new AbortController()
    let active = true
    setError(null)
    if (offset === 0) {
      setMovies([])
      setTotal(0)
      setLoading(true)
    } else {
      setLoadingMore(true)
    }

    const timer = window.setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({
            q: query,
            limit: "24",
            offset: String(offset),
          })
          const response = await fetch(`/api/catalog/movies?${params}`, {
            signal: controller.signal,
          })
          const result = (await response.json()) as {
            error?: string
            items?: CatalogMovie[]
            total?: number
          }
          const items = result.items
          const total = result.total
          if (!response.ok) {
            throw new Error(
              result.error ?? `Catalog request failed (${response.status})`
            )
          }
          if (
            !Array.isArray(items) ||
            typeof total !== "number" ||
            !Number.isInteger(total) ||
            total < 0
          ) {
            throw new Error("The catalog returned an invalid search result.")
          }
          if (!active) return
          setMovies((current) =>
            offset === 0 ? items : [...current, ...items]
          )
          setTotal(total)
        } catch (requestError) {
          if (!active || controller.signal.aborted) return
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to search the movie catalog."
          )
        } finally {
          if (active) {
            setLoading(false)
            setLoadingMore(false)
          }
        }
      },
      offset === 0 ? 180 : 0
    )

    return () => {
      active = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, offset, query])

  return {
    movies,
    total,
    loading,
    loadingMore,
    error,
    hasMore: movies.length < total,
  }
}

function CatalogShelf({
  query,
  movies,
  loading,
  error,
  onDetails,
}: {
  query: string
  movies: CatalogMovie[]
  loading: boolean
  error: string | null
  onDetails: (tmdbId: number) => void
}) {
  return (
    <Shelf
      id="movie-catalog"
      title="Movies"
      poster
      compact
      browseHref="/movies"
    >
      {movies.map((movie) => (
        <CatalogPosterCard
          key={movie.tmdbId}
          movie={movie}
          onDetails={onDetails}
        />
      ))}
      {loading && (
        <p className="projmovie-catalog-status" role="status">
          Loading catalog…
        </p>
      )}
      {!loading && error && (
        <p className="projmovie-catalog-status" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && query && movies.length === 0 && (
        <p className="projmovie-catalog-status" role="status">
          No catalog movies match “{query}”.
        </p>
      )}
    </Shelf>
  )
}

function CatalogSearchResult({
  movie,
  onPress,
}: {
  movie: CatalogMovie
  onPress: () => void
}) {
  return (
    <Button
      className="projmovie-search-result"
      onPress={onPress}
      type="button"
      variant="ghost"
    >
      <span className="projmovie-search-result__poster">
        <CatalogPosterImage
          key={movie.tmdbId}
          alt=""
          className="projmovie-search-result__image"
          movieId={movie.tmdbId}
          sizes="48px"
          source={movie.posterUrl}
        />
      </span>
      <span className="projmovie-search-result__copy">
        <span className="projmovie-search-result__title">{movie.title}</span>
        <span className="projmovie-search-result__meta">
          {movie.releaseDate?.slice(0, 4) ?? "Year unknown"}
          {movie.genres.length > 0 &&
            ` · ${movie.genres.slice(0, 2).join(" · ")}`}
        </span>
      </span>
    </Button>
  )
}

function catalogNames(items: CatalogObject[], key: string): string[] {
  return items.flatMap((item) => {
    const value = item[key]
    return typeof value === "string" ? [value] : []
  })
}

function catalogValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value)
  }
  return "—"
}

function CatalogDetailsDialog({
  tmdbId,
  onOpenChange,
}: {
  tmdbId: number | null
  onOpenChange: (isOpen: boolean) => void
}) {
  const [details, setDetails] = useState<CatalogMovieDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showVidlinkPlayer, setShowVidlinkPlayer] = useState(false)

  useEffect(() => {
    if (tmdbId === null) {
      setDetails(null)
      setError(null)
      setLoading(false)
      setShowVidlinkPlayer(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setDetails(null)
    setError(null)
    setLoading(true)
    setShowVidlinkPlayer(false)

    fetch(`/api/catalog/movies/${tmdbId}`, { signal: controller.signal })
      .then(async (response) => {
        const result = (await response.json()) as
          CatalogMovieDetails | { error?: string }
        if (!response.ok) {
          throw new Error(
            "error" in result
              ? (result.error ?? `Catalog request failed (${response.status})`)
              : `Catalog request failed (${response.status})`
          )
        }
        return result as CatalogMovieDetails
      })
      .then((result) => {
        if (active) setDetails(result)
      })
      .catch((requestError: unknown) => {
        if (!active || controller.signal.aborted) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load movie details."
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [tmdbId])

  const movie = details?.movie
  const director = details
    ? catalogNames(
        details.credits.crew.filter((member) => member.job === "Director"),
        "name"
      )
    : []
  const imdbId = details?.links.find((link) => link.imdbId)?.imdbId

  return (
    <Dialog
      className="projmovie-dialog projmovie-catalog-details-dialog"
      isOpen={tmdbId !== null}
      onOpenChange={onOpenChange}
    >
      <DialogHeader className="projmovie-dialog__header">
        <p className="projmovie-eyebrow">Movie catalog</p>
        <DialogTitle>{movie?.title ?? "Movie details"}</DialogTitle>
        <DialogDescription>
          {movie
            ? [
                movie.releaseDate?.slice(0, 4),
                movie.runtime ? `${Math.round(movie.runtime)} min` : null,
                movie.genres.join(" · "),
              ]
                .filter(Boolean)
                .join(" · ")
            : "Details from the imported movie datasets."}
        </DialogDescription>
      </DialogHeader>
      {loading && (
        <p className="projmovie-catalog-status" role="status">
          Loading movie details…
        </p>
      )}
      {error && (
        <p className="projmovie-catalog-status" role="alert">
          {error}
        </p>
      )}
      {details && movie && (
        <div className="projmovie-catalog-details">
          <div className="projmovie-catalog-details__poster-frame">
            <div className="projmovie-catalog-poster-placeholder" aria-hidden>
              {movie.title}
            </div>
            <CatalogPosterImage
              key={movie.tmdbId}
              alt={`Poster for ${movie.title}`}
              className="projmovie-catalog-details__poster"
              movieId={movie.tmdbId}
              sizes="(max-width: 600px) 120px, 220px"
              source={movie.posterUrl}
            />
          </div>
          <div className="projmovie-catalog-details__content">
            <Button
              aria-expanded={showVidlinkPlayer}
              className="projmovie-primary-button projmovie-catalog-watch-button"
              onPress={() => setShowVidlinkPlayer((isOpen) => !isOpen)}
              type="button"
            >
              <Play aria-hidden="true" fill="currentColor" />
              {showVidlinkPlayer ? "Hide player" : "Watch with Vidlink"}
            </Button>
            {showVidlinkPlayer && (
              <div className="projmovie-catalog-player">
                <VidlinkPlayer mediaType="movie" tmdbId={movie.tmdbId} />
              </div>
            )}
            {movie.overview && (
              <p className="projmovie-details-plot">{movie.overview}</p>
            )}
            <dl className="projmovie-details-grid">
              <div>
                <dt>TMDb ID</dt>
                <dd>{movie.tmdbId}</dd>
              </div>
              <div>
                <dt>Original title</dt>
                <dd>{movie.originalTitle ?? "—"}</dd>
              </div>
              <div>
                <dt>Director</dt>
                <dd>{director.join(", ") || "—"}</dd>
              </div>
              <div>
                <dt>TMDb rating</dt>
                <dd>
                  {movie.voteAverage === null
                    ? "—"
                    : `${movie.voteAverage.toFixed(1)} / 10 (${movie.voteCount ?? 0} votes)`}
                </dd>
              </div>
              <div>
                <dt>MovieLens full ratings</dt>
                <dd>
                  {movie.ratings.full
                    ? `${movie.ratings.full.averageRating.toFixed(2)} / 5 (${movie.ratings.full.ratingCount} ratings)`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>MovieLens small ratings</dt>
                <dd>
                  {movie.ratings.small
                    ? `${movie.ratings.small.averageRating.toFixed(2)} / 5 (${movie.ratings.small.ratingCount} ratings)`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Budget</dt>
                <dd>{movie.budget?.toLocaleString() ?? "—"}</dd>
              </div>
              <div>
                <dt>Revenue</dt>
                <dd>{movie.revenue?.toLocaleString() ?? "—"}</dd>
              </div>
              <div>
                <dt>Original language</dt>
                <dd>{movie.originalLanguage ?? "—"}</dd>
              </div>
              <div>
                <dt>Production companies</dt>
                <dd>
                  {catalogNames(movie.productionCompanies, "name").join(", ") ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>Production countries</dt>
                <dd>
                  {catalogNames(movie.productionCountries, "name").join(", ") ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>Keywords</dt>
                <dd>
                  {catalogNames(details.keywords, "name").join(", ") || "—"}
                </dd>
              </div>
              <div>
                <dt>MovieLens IDs</dt>
                <dd>
                  {details.links.map((link) => link.movieId).join(", ") || "—"}
                </dd>
              </div>
            </dl>
            <section className="projmovie-catalog-credits">
              <h3>Cast</h3>
              <p>
                {details.credits.cast
                  .slice(0, 12)
                  .map((person) => {
                    const name = catalogValue(person.name)
                    return typeof person.character === "string"
                      ? `${name} as ${person.character}`
                      : name
                  })
                  .join(" · ") || "No cast information"}
              </p>
            </section>
            {movie.homepage && (
              <a
                className="projmovie-catalog-homepage"
                href={movie.homepage}
                rel="noreferrer"
                target="_blank"
              >
                Visit official site
              </a>
            )}
            {imdbId && (
              <a
                className="projmovie-catalog-homepage"
                href={`https://www.imdb.com/title/tt${imdbId}/`}
                rel="noreferrer"
                target="_blank"
              >
                View on IMDb
              </a>
            )}
          </div>
        </div>
      )}
    </Dialog>
  )
}

function useCatalogSeries() {
  const [series, setSeries] = useState<CatalogSeries[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadSeries() {
      try {
        const response = await fetch("/api/catalog/series?page=1", {
          signal: controller.signal,
        })
        const result = (await response.json()) as {
          error?: string
          items?: CatalogSeries[]
        }
        if (!response.ok) {
          throw new Error(
            result.error ?? `Series request failed (${response.status})`
          )
        }
        if (!Array.isArray(result.items)) {
          throw new Error("TMDb returned an invalid TV catalog.")
        }
        if (active) setSeries(result.items)
      } catch (requestError) {
        if (!active || controller.signal.aborted) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load TV series."
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadSeries()
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  return { series, loading, error }
}

function SeriesCatalogShelf({
  series,
  loading,
  error,
}: {
  series: CatalogSeries[]
  loading: boolean
  error: string | null
}) {
  return (
    <Shelf id="series" title="Series" poster compact browseHref="/series">
      {series.map((item) => (
        <SeriesPosterCard key={item.tmdbId} series={item} />
      ))}
      {loading && (
        <p className="projmovie-catalog-status" role="status">
          Loading series…
        </p>
      )}
      {!loading && error && (
        <p className="projmovie-catalog-status" role="alert">
          {error}
        </p>
      )}
    </Shelf>
  )
}

export default function ProjmovieHome() {
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchOffset, setSearchOffset] = useState(0)
  const [playerOpen, setPlayerOpen] = useState(false)
  const [activeCatalogMovieId, setActiveCatalogMovieId] = useState<
    number | null
  >(null)
  const normalizedQuery = query.trim()
  const catalogShelf = useCatalogMovies(normalizedQuery)
  const seriesShelf = useCatalogSeries()
  const catalogSearch = useCatalogSearch(
    normalizedQuery,
    searchOffset,
    searchOpen
  )

  return (
    <div className="projmovie">
      <header className="projmovie-topbar">
        <a className="projmovie-brand" href="#home" aria-label="Projmovie home">
          proj<span>movie</span>
        </a>
        <nav className="projmovie-nav" aria-label="Main navigation">
          <a href="#home">Home</a>
          <a href="/movies">Movies</a>
          <a href="/series">Series</a>
          <Button
            aria-label="Search the movie catalog"
            className="projmovie-icon-button projmovie-search-button"
            onPress={() => {
              setSearchOffset(0)
              setSearchOpen(true)
            }}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Search aria-hidden="true" />
          </Button>
        </nav>
      </header>

      <section
        className="projmovie-hero"
        id="home"
        aria-labelledby="hero-title"
      >
        <Image
          alt=""
          className="projmovie-hero__image"
          fill
          priority
          sizes="100vw"
          src={photoUrl("photo-1478720568477-152d9b164e26")}
        />
        <div className="projmovie-hero__shade" aria-hidden="true" />
        <div className="projmovie-hero__content">
          <Card className="projmovie-hero-card">
            <CardContent>
              <p className="projmovie-eyebrow">Movies and series</p>
              <h1 id="hero-title">Find your next story.</h1>
              <p className="projmovie-hero-copy">
                Explore movies and TV series by genre.
              </p>
              <div className="projmovie-hero-actions">
                <Button
                  className="projmovie-primary-button"
                  onPress={() => setPlayerOpen(true)}
                  size="lg"
                  type="button"
                >
                  <Play aria-hidden="true" fill="currentColor" />
                  Test Mux player
                </Button>
                <a className="projmovie-secondary-link" href="/movies">
                  Browse movies
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <main className="projmovie-main">
        <CatalogShelf
          query={normalizedQuery}
          movies={catalogShelf.movies}
          loading={catalogShelf.loading}
          error={catalogShelf.error}
          onDetails={setActiveCatalogMovieId}
        />
        <SeriesCatalogShelf
          series={seriesShelf.series}
          loading={seriesShelf.loading}
          error={seriesShelf.error}
        />
      </main>

      <footer className="projmovie-footer">
        Projmovie · Great stories, one frame at a time.
      </footer>

      <Dialog
        className="projmovie-dialog projmovie-player-dialog"
        isOpen={playerOpen}
        onOpenChange={(isOpen) => {
          setPlayerOpen(isOpen)
        }}
      >
        <DialogHeader className="projmovie-dialog__header">
          <p className="projmovie-eyebrow">Playback test</p>
          <DialogTitle>Mux test stream</DialogTitle>
          <DialogDescription>HLS sample stream player test.</DialogDescription>
        </DialogHeader>
        {playerOpen && (
          <VideoPlayer>
            <VideoSkin className="aspect-video w-full">
              <HlsJsVideo
                playsInline
                poster={photoUrl("photo-1478720568477-152d9b164e26", true)}
                preload="none"
                src={demoMuxStreamUrl}
              />
            </VideoSkin>
          </VideoPlayer>
        )}
      </Dialog>

      <CatalogDetailsDialog
        tmdbId={activeCatalogMovieId}
        onOpenChange={(isOpen) => {
          if (!isOpen) setActiveCatalogMovieId(null)
        }}
      />

      <Dialog
        className="projmovie-dialog projmovie-search-dialog"
        isOpen={searchOpen}
        onOpenChange={(isOpen) => {
          setSearchOpen(isOpen)
          if (isOpen) setSearchOffset(0)
        }}
      >
        <DialogHeader className="projmovie-dialog__header">
          <DialogTitle>Search the movie catalog</DialogTitle>
          <DialogDescription>
            Search all imported movies by title, cast, or keywords. Results load
            as you browse.
          </DialogDescription>
        </DialogHeader>
        <label className="projmovie-search-field">
          <Search aria-hidden="true" />
          <Input
            autoFocus
            aria-label="Search movies, cast, and keywords"
            onChange={(event) => {
              setSearchOffset(0)
              setQuery(event.target.value)
            }}
            placeholder="Search movies, cast, or keywords"
            type="search"
            value={query}
          />
        </label>
        {normalizedQuery && (
          <div
            aria-busy={catalogSearch.loading || catalogSearch.loadingMore}
            aria-live="polite"
            className="projmovie-search-results"
          >
            {catalogSearch.loading && (
              <p className="projmovie-catalog-status" role="status">
                Searching the movie catalog…
              </p>
            )}
            {catalogSearch.error && (
              <p className="projmovie-catalog-status" role="alert">
                {catalogSearch.error}
              </p>
            )}
            {!catalogSearch.loading &&
              !catalogSearch.error &&
              catalogSearch.movies.length === 0 && (
                <p className="projmovie-catalog-status" role="status">
                  No catalog movies match “{normalizedQuery}”.
                </p>
              )}
            {!catalogSearch.loading && !catalogSearch.error && (
              <p className="projmovie-search-count" role="status">
                Showing {catalogSearch.movies.length} of {catalogSearch.total}{" "}
                matches
              </p>
            )}
            {catalogSearch.movies.map((movie) => (
              <CatalogSearchResult
                key={movie.tmdbId}
                movie={movie}
                onPress={() => {
                  setActiveCatalogMovieId(movie.tmdbId)
                  setSearchOpen(false)
                }}
              />
            ))}
            {catalogSearch.loadingMore && (
              <p className="projmovie-catalog-status" role="status">
                Loading more results…
              </p>
            )}
            {catalogSearch.hasMore &&
              !catalogSearch.loading &&
              !catalogSearch.loadingMore &&
              !catalogSearch.error && (
                <Button
                  className="projmovie-search-load-more"
                  onPress={() => setSearchOffset(catalogSearch.movies.length)}
                  type="button"
                  variant="secondary"
                >
                  Load more results
                </Button>
              )}
          </div>
        )}
      </Dialog>
    </div>
  )
}
