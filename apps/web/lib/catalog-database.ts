import { getCloudflareContext } from "@opennextjs/cloudflare"

export class CatalogDatabaseUnavailableError extends Error {
  constructor() {
    super(
      "The Cloudflare D1 catalog is unavailable. Apply the catalog migration and import the catalog data."
    )
    this.name = "CatalogDatabaseUnavailableError"
  }
}

export function getCatalogDatabase(): D1Database {
  const database = getCloudflareContext().env.CATALOG_DB
  if (!database) {
    throw new CatalogDatabaseUnavailableError()
  }
  return database
}
