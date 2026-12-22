"use client"

import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"

function photoUrl(id: string) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&h=960&q=85`
}

const fallbackPosterImages = [
  "photo-1470770841072-f978cf4d019e",
  "photo-1446776811953-b23d57bd21aa",
  "photo-1518837695005-2083093ee35b",
  "photo-1500375592092-40eb2168fd21",
  "photo-1464822759023-fed622ff2c3b",
  "photo-1470252649378-9c29740c9fa8",
]

export function CatalogPosterImage({
  movieId,
  source,
  alt,
  sizes,
  className,
  mediaType = "movie",
}: {
  movieId: number
  source: string | null
  alt: string
  sizes: string
  className: string
  mediaType?: "movie" | "series"
}) {
  const fallbackImage =
    fallbackPosterImages[movieId % fallbackPosterImages.length] ??
    "photo-1470770841072-f978cf4d019e"
  const fallbackSource = photoUrl(fallbackImage)
  const sourceUrl = source || null
  const mediaEndpoint = mediaType === "series" ? "series" : "movies"
  const [posters, setPosters] = useState<string[]>([])
  const [posterIndex, setPosterIndex] = useState(-1)
  const [usingFallback, setUsingFallback] = useState(false)
  const [hideImage, setHideImage] = useState(false)
  const refreshAttempted = useRef(false)
  const controllerRef = useRef<AbortController | null>(null)

  const refreshPosters = useCallback(async () => {
    if (refreshAttempted.current) return
    refreshAttempted.current = true
    const controller = new AbortController()
    controllerRef.current = controller

    try {
      const response = await fetch(
        `/api/catalog/${mediaEndpoint}/${movieId}/posters`,
        { signal: controller.signal }
      )
      const result = (await response.json()) as {
        error?: string
        posters?: unknown
      }
      if (!response.ok) {
        throw new Error(
          result.error ?? `TMDb poster lookup failed (${response.status})`
        )
      }
      if (!Array.isArray(result.posters)) {
        throw new Error("TMDb returned an invalid poster list.")
      }

      const candidates = [
        ...new Set(
          result.posters.filter(
            (poster): poster is string =>
              typeof poster === "string" && poster !== sourceUrl
          )
        ),
      ]
      if (candidates.length > 0) {
        setPosters(candidates)
        setPosterIndex(0)
      } else {
        setUsingFallback(true)
      }
    } catch {
      if (!controller.signal.aborted) setUsingFallback(true)
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }, [mediaEndpoint, movieId, sourceUrl])

  useEffect(() => {
    if (!sourceUrl) void refreshPosters()
    return () => controllerRef.current?.abort()
  }, [refreshPosters, sourceUrl])

  const imageSource = hideImage
    ? null
    : usingFallback
      ? fallbackSource
      : posterIndex >= 0
        ? (posters[posterIndex] ?? fallbackSource)
        : sourceUrl

  function handleImageError() {
    if (imageSource === fallbackSource) {
      setHideImage(true)
      return
    }
    if (posterIndex >= 0 && posterIndex + 1 < posters.length) {
      setPosterIndex(posterIndex + 1)
      return
    }
    if (!refreshAttempted.current) {
      void refreshPosters()
      return
    }
    setUsingFallback(true)
  }

  if (!imageSource) return null

  return (
    <Image
      alt={alt}
      className={className}
      fill
      onError={handleImageError}
      sizes={sizes}
      src={imageSource}
    />
  )
}
