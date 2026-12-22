export type RatingSummary = {
  averageRating: number
  ratingCount: number
}

export type CatalogMovie = {
  tmdbId: number
  title: string
  originalTitle: string | null
  overview: string | null
  releaseDate: string | null
  runtime: number | null
  genres: string[]
  posterUrl: string | null
  popularity: number | null
  voteAverage: number | null
  voteCount: number | null
  ratings: {
    full: RatingSummary | null
    small: RatingSummary | null
  }
}

export type CatalogSeries = {
  tmdbId: number
  name: string
  originalName: string
  overview: string | null
  firstAirDate: string | null
  genreIds: number[]
  posterUrl: string | null
  popularity: number | null
  voteAverage: number | null
  voteCount: number | null
}

export type CatalogSeriesDetails = Omit<CatalogSeries, "genreIds"> & {
  genres: string[]
  status: string | null
  numberOfSeasons: number | null
  numberOfEpisodes: number | null
  episodeRunTime: number[]
  createdBy: string[]
}

export type CatalogGenre = {
  id: number
  name: string
}

export type CatalogObject = {
  [key: string]: unknown
}

export type CatalogMovieDetails = {
  movie: CatalogMovie & {
    adult: boolean | null
    belongsToCollection: CatalogObject | null
    budget: number | null
    homepage: string | null
    imdbId: string | null
    originalLanguage: string | null
    productionCompanies: CatalogObject[]
    productionCountries: CatalogObject[]
    spokenLanguages: CatalogObject[]
    status: string | null
    tagline: string | null
    revenue: number | null
    video: boolean | null
  }
  credits: {
    cast: CatalogObject[]
    crew: CatalogObject[]
  }
  keywords: CatalogObject[]
  links: {
    movieId: number
    imdbId: string | null
  }[]
}
