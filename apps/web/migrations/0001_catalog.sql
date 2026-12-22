CREATE TABLE IF NOT EXISTS movies (
    tmdb_id INTEGER PRIMARY KEY,
    adult INTEGER,
    belongs_to_collection TEXT,
    budget INTEGER,
    genres TEXT NOT NULL,
    homepage TEXT,
    imdb_id TEXT,
    original_language TEXT,
    original_title TEXT,
    overview TEXT,
    popularity REAL,
    poster_path TEXT,
    production_companies TEXT NOT NULL,
    production_countries TEXT NOT NULL,
    release_date TEXT,
    revenue INTEGER,
    runtime REAL,
    spoken_languages TEXT NOT NULL,
    status TEXT,
    tagline TEXT,
    title TEXT NOT NULL,
    video INTEGER,
    vote_average REAL,
    vote_count INTEGER
);

CREATE TABLE IF NOT EXISTS credits (
    tmdb_id INTEGER PRIMARY KEY,
    cast_json TEXT NOT NULL,
    crew_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS keywords (
    tmdb_id INTEGER PRIMARY KEY,
    keywords_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS links (
    movie_id INTEGER PRIMARY KEY,
    imdb_id TEXT,
    tmdb_id INTEGER
);

CREATE TABLE IF NOT EXISTS ratings_summary (
    tmdb_id INTEGER NOT NULL,
    source TEXT NOT NULL,
    average_rating REAL NOT NULL,
    rating_count INTEGER NOT NULL,
    PRIMARY KEY (tmdb_id, source)
);

CREATE VIRTUAL TABLE IF NOT EXISTS movie_search USING fts5(
    tmdb_id UNINDEXED,
    title,
    original_title,
    overview,
    genres,
    cast_names,
    crew_names,
    keywords,
    tokenize='unicode61'
);

CREATE INDEX IF NOT EXISTS idx_movies_popularity
    ON movies (popularity DESC);
CREATE INDEX IF NOT EXISTS idx_links_tmdb_id
    ON links (tmdb_id);
CREATE INDEX IF NOT EXISTS idx_ratings_summary_source
    ON ratings_summary (source, tmdb_id);
