import { notFound } from "next/navigation"

import { CatalogTitlePage } from "@/components/catalog-title-page"

export default async function SeriesDetailsPage({
  params,
}: {
  params: Promise<{ tmdbId: string }>
}) {
  const { tmdbId: rawId } = await params
  const tmdbId = Number(rawId)
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) notFound()

  return <CatalogTitlePage mediaType="series" tmdbId={tmdbId} />
}
