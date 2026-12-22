"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"

import { CatalogPosterImage } from "@/components/catalog-poster-image"
import { Card, CardContent } from "@workspace/ui/components/card"
import type {
  CatalogGenre,
  CatalogMovie,
  CatalogSeries,
} from "@/lib/catalog-types"

type MediaType = "movie" | "series"

type BrowseItem = {
  tmdbId: number
  title: string
  releaseDate: string | null
  genres: string[]
  genreIds: number[]
  posterUrl: string | null
  voteAverage: number | null
}

type GenreOption = { value: string; label: string }

function isCatalogGenres(value: unknown): value is CatalogGenre[] {
  return (
    Array.isArray(value) &&
    value.every(
      (genre) =>
        typeof genre === "object" &&
        genre !== null &&
        "id" in genre &&
        typeof genre.id === "number" &&
        "name" in genre &&
        typeof genre.name === "string"
    )
  )
}

function toMovieItem(movie: CatalogMovie): BrowseItem {
  return {
    tmdbId: movie.tmdbId,
    title: movie.title,
    releaseDate: movie.releaseDate,
    genres: movie.genres,
    genreIds: [],
    posterUrl: movie.posterUrl,
    voteAverage: movie.voteAverage,
  }
}

function toSeriesItem(series: CatalogSeries): BrowseItem {
  return {
    tmdbId: series.tmdbId,
    title: series.name,
    releaseDate: series.firstAirDate,
    genres: [],
    genreIds: series.genreIds,
    posterUrl: series.posterUrl,
    voteAverage: series.voteAverage,
  }
}

export default function ProjmovieLibraryPage({
  mediaType,
}: {
  mediaType: MediaType
}) {
  const [genreOptions, setGenreOptions] = useState<GenreOption[]>([])
  const [selectedGenre, setSelectedGenre] = useState("")
  const [genreError, setGenreError] = useState<string | null>(null)
  const [items, setItems] = useState<BrowseItem[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const seriesGenreNames = useMemo(
    () =>
      new Map(genreOptions.map(({ value, label }) => [Number(value), label])),
    [genreOptions]
  )

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setGenreError(null)

    async function loadGenres() {
      try {
        const path =
          mediaType === "movie"
            ? "/api/catalog/movies/genres"
            : "/api/catalog/series/genres"
        const response = await fetch(path, { signal: controller.signal })
        const result = (await response.json()) as {
          error?: string
          genres?: unknown
        }
        if (!response.ok) {
          throw new Error(
            result.error ?? `Genre request failed (${response.status})`
          )
        }

        if (mediaType === "movie") {
          if (
            !Array.isArray(result.genres) ||
            !result.genres.every((genre) => typeof genre === "string")
          ) {
            throw new Error("The catalog returned an invalid movie genre list.")
          }
          if (active) {
            setGenreOptions(
              result.genres.map((name) => ({ value: name, label: name }))
            )
          }
        } else {
          if (!isCatalogGenres(result.genres)) {
            throw new Error("TMDb returned an invalid TV genre list.")
          }
          if (active) {
            setGenreOptions(
              result.genres.map(({ id, name }) => ({
                value: String(id),
                label: name,
              }))
            )
          }
        }
      } catch (requestError) {
        if (!active || controller.signal.aborted) return
        setGenreError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load genres."
        )
      }
    }

    void loadGenres()
    return () => {
      active = false
      controller.abort()
    }
  }, [mediaType])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)
    if (page === 0) setItems([])

    async function loadItems() {
      try {
        const params = new URLSearchParams()
        let endpoint: string
        if (mediaType === "movie") {
          params.set("limit", "24")
          params.set("offset", String(page * 24))
          if (selectedGenre) params.set("genre", selectedGenre)
          endpoint = "/api/catalog/movies"
        } else {
          params.set("page", String(page + 1))
          if (selectedGenre) params.set("genreId", selectedGenre)
          endpoint = "/api/catalog/series"
        }

        const response = await fetch(`${endpoint}?${params}`, {
          signal: controller.signal,
        })
        const result = (await response.json()) as {
          error?: string
          items?: CatalogMovie[] | CatalogSeries[]
          total?: number
          totalPages?: number
        }
        if (!response.ok) {
          throw new Error(
            result.error ?? `Catalog request failed (${response.status})`
          )
        }
        if (!Array.isArray(result.items)) {
          throw new Error("The catalog returned an invalid title list.")
        }

        let moreResults: boolean
        if (mediaType === "movie") {
          if (
            typeof result.total !== "number" ||
            !Number.isSafeInteger(result.total) ||
            result.total < 0
          ) {
            throw new Error("The catalog returned an invalid result count.")
          }
          moreResults = (page + 1) * 24 < result.total
        } else {
          if (
            typeof result.totalPages !== "number" ||
            !Number.isSafeInteger(result.totalPages) ||
            result.totalPages < 0
          ) {
            throw new Error("TMDb returned an invalid page count.")
          }
          moreResults = page + 1 < result.totalPages
        }

        const nextItems =
          mediaType === "movie"
            ? (result.items as CatalogMovie[]).map(toMovieItem)
            : (result.items as CatalogSeries[]).map(toSeriesItem)
        if (!active) return
        setItems((current) =>
          page === 0 ? nextItems : [...current, ...nextItems]
        )
        setHasMore(moreResults)
      } catch (requestError) {
        if (!active || controller.signal.aborted) return
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load titles."
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadItems()
    return () => {
      active = false
      controller.abort()
    }
  }, [mediaType, page, selectedGenre])

  function chooseGenre(value: string) {
    setSelectedGenre(value)
    setPage(0)
    setItems([])
  }

  const isMovie = mediaType === "movie"
  const title = isMovie ? "Movies" : "Series"
  const description = isMovie
    ? "Explore the imported movie catalog by genre."
    : "Browse TV series from TMDb by genre."

  return (
    <div className="projmovie">
      <header className="projmovie-topbar">
        <a className="projmovie-brand" href="/" aria-label="Projmovie home">
          proj<span>movie</span>
        </a>
        <nav className="projmovie-nav" aria-label="Main navigation">
          <a href="/">Home</a>
          <a href="/movies" aria-current={isMovie ? "page" : undefined}>
            Movies
          </a>
          <a href="/series" aria-current={!isMovie ? "page" : undefined}>
            Series
          </a>
        </nav>
      </header>

      <main className="projmovie-library-main">
        <p className="projmovie-eyebrow">Browse by genre</p>
        <h1>{title}</h1>
        <p className="projmovie-library-description">{description}</p>

        {genreError && (
          <p className="projmovie-catalog-status" role="alert">
            {genreError}
          </p>
        )}
        <div
          className="projmovie-genre-list"
          aria-label={`${title} genres`}
          role="group"
        >
          <button
            aria-pressed={!selectedGenre}
            className={`projmovie-genre-chip${!selectedGenre ? "is-active" : ""}`}
            onClick={() => chooseGenre("")}
            type="button"
          >
            All
          </button>
          {genreOptions.map((genre) => (
            <button
              key={genre.value}
              aria-pressed={selectedGenre === genre.value}
              className={`projmovie-genre-chip${selectedGenre === genre.value ? "is-active" : ""}`}
              onClick={() => chooseGenre(genre.value)}
              type="button"
            >
              {genre.label}
            </button>
          ))}
        </div>

        <div className="projmovie-library-grid">
          {items.map((item) => {
            const genres =
              item.genres.length > 0
                ? item.genres
                : item.genreIds.flatMap((id) => {
                    const name = seriesGenreNames.get(id)
                    return name ? [name] : []
                  })

            return (
              <Card
                className="projmovie-poster-card projmovie-library-card"
                key={item.tmdbId}
              >
                <div className="projmovie-poster-card__art">
                  <div
                    className="projmovie-catalog-poster-placeholder"
                    aria-hidden="true"
                  >
                    {item.title}
                  </div>
                  <Link
                    aria-label={`View information for ${item.title}`}
                    className="projmovie-poster-card__link"
                    href={`/${isMovie ? "movies" : "series"}/${item.tmdbId}`}
                  >
                    <CatalogPosterImage
                      alt=""
                      className="projmovie-poster-card__image"
                      mediaType={isMovie ? "movie" : "series"}
                      movieId={item.tmdbId}
                      sizes="(max-width: 480px) 42vw, (max-width: 900px) 25vw, 180px"
                      source={item.posterUrl}
                    />
                    <h2 className="projmovie-poster-card__title">
                      {item.title}
                    </h2>
                  </Link>
                </div>
                <CardContent className="projmovie-poster-card__meta">
                  <span>
                    {genres.slice(0, 2).join(" · ") || "Genre unavailable"}
                  </span>
                  <span className="projmovie-catalog-card__year">
                    {item.releaseDate?.slice(0, 4) ?? "Year unknown"}
                    {item.voteAverage !== null &&
                      ` · TMDb ${item.voteAverage.toFixed(1)}`}
                  </span>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {loading && (
          <p className="projmovie-catalog-status" role="status">
            Loading {title.toLowerCase()}…
          </p>
        )}
        {!loading && error && (
          <p className="projmovie-catalog-status" role="alert">
            {error}
          </p>
        )}
        {!loading && !error && items.length === 0 && (
          <p className="projmovie-catalog-status" role="status">
            No {title.toLowerCase()} found for this genre.
          </p>
        )}
        {hasMore && !loading && (
          <button
            className="projmovie-load-more"
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            Load more
          </button>
        )}
      </main>

      <footer className="projmovie-footer">
        Projmovie · Great stories, one frame at a time.
      </footer>
    </div>
  )
}
