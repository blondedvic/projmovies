from __future__ import annotations

import argparse
import ast
import csv
import json
import math
import os
import sqlite3
from pathlib import Path
from typing import Any, Iterable


DATABASE_PATH = Path(__file__).resolve().parents[1] / ".data" / "projmovie.sqlite"
RATING_BATCH_SIZE = 25_000
MOVIE_INSERT = """
INSERT OR REPLACE INTO movies (
    tmdb_id, adult, belongs_to_collection, budget, genres, homepage, imdb_id,
    original_language, original_title, overview, popularity, poster_path,
    production_companies, production_countries, release_date, revenue, runtime,
    spoken_languages, status, tagline, title, video, vote_average, vote_count
) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
)
"""

SCHEMA = """
CREATE TABLE movies (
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
CREATE TABLE credits (
    tmdb_id INTEGER PRIMARY KEY,
    cast_json TEXT NOT NULL,
    crew_json TEXT NOT NULL
);
CREATE TABLE keywords (
    tmdb_id INTEGER PRIMARY KEY,
    keywords_json TEXT NOT NULL
);
CREATE TABLE links (
    movie_id INTEGER PRIMARY KEY,
    imdb_id TEXT,
    tmdb_id INTEGER
);
CREATE TABLE ratings (
    user_id INTEGER NOT NULL,
    movie_id INTEGER NOT NULL,
    rating REAL NOT NULL,
    timestamp INTEGER NOT NULL
);
CREATE TABLE ratings_small (
    user_id INTEGER NOT NULL,
    movie_id INTEGER NOT NULL,
    rating REAL NOT NULL,
    timestamp INTEGER NOT NULL
);
CREATE TABLE ratings_summary (
    tmdb_id INTEGER NOT NULL,
    source TEXT NOT NULL,
    average_rating REAL NOT NULL,
    rating_count INTEGER NOT NULL,
    PRIMARY KEY (tmdb_id, source)
);
"""


def parse_float(value: str | None) -> float | None:
    if value is None or not value.strip():
        return None
    try:
        number = float(value)
    except ValueError:
        return None
    return number if math.isfinite(number) else None


def parse_int(value: str | None) -> int | None:
    number = parse_float(value)
    if number is None or not number.is_integer():
        return None
    return int(number)


def parse_bool(value: str | None) -> int | None:
    if value is None or not value.strip():
        return None
    normalized = value.strip().lower()
    if normalized in {"true", "1"}:
        return 1
    if normalized in {"false", "0"}:
        return 0
    return None


def parse_literal(
    value: str | None,
    stats: dict[str, int],
    *,
    expects_list: bool = False,
) -> str | None:
    fallback = "[]" if expects_list else None
    if value is None or not value.strip() or value.strip().lower() == "nan":
        return fallback
    try:
        parsed: Any = ast.literal_eval(value)
    except (SyntaxError, ValueError):
        stats["invalid_structured_values"] += 1
        return fallback
    if expects_list and not isinstance(parsed, list):
        stats["invalid_structured_values"] += 1
        return fallback
    return json.dumps(parsed, ensure_ascii=False)


def csv_rows(path: Path) -> Iterable[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as file:
        yield from csv.DictReader(file)


def batched(rows: Iterable[tuple[Any, ...]], size: int) -> Iterable[list[tuple[Any, ...]]]:
    batch: list[tuple[Any, ...]] = []
    for row in rows:
        batch.append(row)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch


def import_movies(connection: sqlite3.Connection, path: Path, stats: dict[str, int]) -> None:
    seen_ids: set[int] = set()
    rows = []
    for row in csv_rows(path):
        tmdb_id = parse_int(row.get("id"))
        title = (row.get("title") or "").strip()
        if tmdb_id is None or not title:
            stats["movies_skipped"] += 1
            continue
        if tmdb_id in seen_ids:
            stats["duplicate_movie_ids"] += 1
        seen_ids.add(tmdb_id)
        rows.append(
            (
                tmdb_id,
                parse_bool(row.get("adult")),
                parse_literal(row.get("belongs_to_collection"), stats),
                parse_int(row.get("budget")),
                parse_literal(row.get("genres"), stats, expects_list=True) or "[]",
                row.get("homepage") or None,
                row.get("imdb_id") or None,
                row.get("original_language") or None,
                row.get("original_title") or None,
                row.get("overview") or None,
                parse_float(row.get("popularity")),
                row.get("poster_path") or None,
                parse_literal(row.get("production_companies"), stats, expects_list=True)
                or "[]",
                parse_literal(row.get("production_countries"), stats, expects_list=True)
                or "[]",
                row.get("release_date") or None,
                parse_int(row.get("revenue")),
                parse_float(row.get("runtime")),
                parse_literal(row.get("spoken_languages"), stats, expects_list=True)
                or "[]",
                row.get("status") or None,
                row.get("tagline") or None,
                title,
                parse_bool(row.get("video")),
                parse_float(row.get("vote_average")),
                parse_int(row.get("vote_count")),
            )
        )
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(MOVIE_INSERT, rows)
            stats["movies_imported"] += len(rows)
            rows.clear()
    if rows:
        connection.executemany(MOVIE_INSERT, rows)
        stats["movies_imported"] += len(rows)


def import_credits(connection: sqlite3.Connection, path: Path, stats: dict[str, int]) -> None:
    rows = []
    for row in csv_rows(path):
        tmdb_id = parse_int(row.get("id"))
        if tmdb_id is None:
            stats["credits_skipped"] += 1
            continue
        rows.append(
            (
                tmdb_id,
                parse_literal(row.get("cast"), stats, expects_list=True) or "[]",
                parse_literal(row.get("crew"), stats, expects_list=True) or "[]",
            )
        )
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(
                "INSERT OR REPLACE INTO credits "
                "(tmdb_id, cast_json, crew_json) VALUES (?, ?, ?)",
                rows,
            )
            stats["credits_imported"] += len(rows)
            rows.clear()
    if rows:
        connection.executemany(
            "INSERT OR REPLACE INTO credits "
            "(tmdb_id, cast_json, crew_json) VALUES (?, ?, ?)",
            rows,
        )
        stats["credits_imported"] += len(rows)


def import_keywords(connection: sqlite3.Connection, path: Path, stats: dict[str, int]) -> None:
    rows = []
    for row in csv_rows(path):
        tmdb_id = parse_int(row.get("id"))
        if tmdb_id is None:
            stats["keywords_skipped"] += 1
            continue
        rows.append(
            (
                tmdb_id,
                parse_literal(row.get("keywords"), stats, expects_list=True) or "[]",
            )
        )
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(
                "INSERT OR REPLACE INTO keywords (tmdb_id, keywords_json) VALUES (?, ?)",
                rows,
            )
            stats["keywords_imported"] += len(rows)
            rows.clear()
    if rows:
        connection.executemany(
            "INSERT OR REPLACE INTO keywords (tmdb_id, keywords_json) VALUES (?, ?)",
            rows,
        )
        stats["keywords_imported"] += len(rows)


def import_links(
    connection: sqlite3.Connection, path: Path, stats: dict[str, int]
) -> dict[int, int | None]:
    movie_map: dict[int, int | None] = {}
    rows = []
    for row in csv_rows(path):
        movie_id = parse_int(row.get("movieId"))
        if movie_id is None:
            stats["links_skipped"] += 1
            continue
        tmdb_id = parse_int(row.get("tmdbId"))
        if movie_id in movie_map:
            stats["duplicate_movie_links"] += 1
        movie_map[movie_id] = tmdb_id
        rows.append(
            (movie_id, row.get("imdbId") or None, tmdb_id)
        )
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(
                "INSERT OR REPLACE INTO links (movie_id, imdb_id, tmdb_id) VALUES (?, ?, ?)",
                rows,
            )
            stats["links_imported"] += len(rows)
            rows.clear()
    if rows:
        connection.executemany(
            "INSERT OR REPLACE INTO links (movie_id, imdb_id, tmdb_id) VALUES (?, ?, ?)",
            rows,
        )
        stats["links_imported"] += len(rows)
    return movie_map


def import_additional_links(
    connection: sqlite3.Connection,
    path: Path,
    movie_map: dict[int, int | None],
    stats: dict[str, int],
) -> None:
    for row in csv_rows(path):
        movie_id = parse_int(row.get("movieId"))
        if movie_id is None:
            stats["links_small_skipped"] += 1
            continue

        imdb_id = row.get("imdbId") or None
        tmdb_id = parse_int(row.get("tmdbId"))
        existing = connection.execute(
            "SELECT imdb_id, tmdb_id FROM links WHERE movie_id = ?",
            (movie_id,),
        ).fetchone()
        if existing is not None:
            if existing != (imdb_id, tmdb_id):
                raise ValueError(
                    f"Conflicting link for movieId {movie_id} in {path}"
                )
            stats["links_small_already_present"] += 1
            continue

        connection.execute(
            "INSERT INTO links (movie_id, imdb_id, tmdb_id) VALUES (?, ?, ?)",
            (movie_id, imdb_id, tmdb_id),
        )
        movie_map[movie_id] = tmdb_id
        stats["links_small_imported"] += 1


def import_ratings(
    connection: sqlite3.Connection,
    path: Path,
    table: str,
    movie_map: dict[int, int | None],
    stats: dict[str, int],
) -> None:
    if table not in {"ratings", "ratings_small"}:
        raise ValueError(f"Unexpected ratings table: {table}")
    rows = []
    count = 0
    for row in csv_rows(path):
        user_id = parse_int(row.get("userId"))
        movie_id = parse_int(row.get("movieId"))
        rating = parse_float(row.get("rating"))
        timestamp = parse_int(row.get("timestamp"))
        if user_id is None or movie_id is None or rating is None or timestamp is None:
            stats[f"{table}_skipped"] += 1
            continue
        rows.append((user_id, movie_id, rating, timestamp))
        count += 1
        if movie_map.get(movie_id) is None:
            stats[f"{table}_unmatched"] += 1
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(
                f"INSERT INTO {table} (user_id, movie_id, rating, timestamp) "
                "VALUES (?, ?, ?, ?)",
                rows,
            )
            rows.clear()
        if count % 2_000_000 == 0:
            print(f"Imported {count:,} rows from {path.name}", flush=True)
    if rows:
        connection.executemany(
            f"INSERT INTO {table} (user_id, movie_id, rating, timestamp) "
            "VALUES (?, ?, ?, ?)",
            rows,
        )
    stats[f"{table}_imported"] = count


def names_from_json(value: str | None, include_job: bool = False) -> str:
    parsed: Any = json.loads(value or "[]")
    if not isinstance(parsed, list):
        raise ValueError("Expected an array in imported movie metadata")
    values = []
    for item in parsed:
        if isinstance(item, dict):
            name = item.get("name")
            job = item.get("job") if include_job else None
            if isinstance(name, str):
                values.append(name)
            if isinstance(job, str):
                values.append(job)
    return " ".join(values)


def build_search_index(connection: sqlite3.Connection) -> None:
    connection.execute(
        "CREATE VIRTUAL TABLE movie_search USING fts5("
        "tmdb_id UNINDEXED, title, original_title, overview, genres, "
        "cast_names, crew_names, keywords, tokenize='unicode61')"
    )
    query = """
    SELECT m.tmdb_id, m.title, m.original_title, m.overview, m.genres,
           c.cast_json, c.crew_json, k.keywords_json
    FROM movies AS m
    LEFT JOIN credits AS c ON c.tmdb_id = m.tmdb_id
    LEFT JOIN keywords AS k ON k.tmdb_id = m.tmdb_id
    """
    rows = []
    for row in connection.execute(query):
        rows.append(
            (
                str(row[0]),
                row[1] or "",
                row[2] or "",
                row[3] or "",
                names_from_json(row[4]),
                names_from_json(row[5]),
                names_from_json(row[6], include_job=True),
                names_from_json(row[7]),
            )
        )
        if len(rows) == RATING_BATCH_SIZE:
            connection.executemany(
                "INSERT INTO movie_search "
                "(tmdb_id, title, original_title, overview, genres, cast_names, "
                "crew_names, keywords) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                rows,
            )
            rows.clear()
    if rows:
        connection.executemany(
            "INSERT INTO movie_search "
            "(tmdb_id, title, original_title, overview, genres, cast_names, "
            "crew_names, keywords) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            rows,
        )


def add_indexes(connection: sqlite3.Connection) -> None:
    connection.executescript(
        """
        CREATE INDEX idx_movies_popularity ON movies (popularity DESC);
        CREATE INDEX idx_links_tmdb_id ON links (tmdb_id);
        CREATE INDEX idx_ratings_summary_source ON ratings_summary (source, tmdb_id);
        """
    )


def create_database(
    *,
    movies_path: Path,
    credits_path: Path,
    keywords_path: Path,
    ratings_path: Path,
    ratings_small_path: Path,
    links_path: Path,
    database_path: Path,
    links_small_path: Path | None = None,
    replace: bool = False,
) -> dict[str, int]:
    input_paths = [
        movies_path,
        credits_path,
        keywords_path,
        ratings_path,
        ratings_small_path,
        links_path,
    ]
    if links_small_path is not None:
        input_paths.append(links_small_path)
    missing = [str(path) for path in input_paths if not path.is_file()]
    if missing:
        raise FileNotFoundError("Missing CSV input(s): " + ", ".join(missing))
    if database_path.exists() and not replace:
        raise FileExistsError(
            f"Database already exists: {database_path}. Use --replace to rebuild it."
        )

    database_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = database_path.with_name(f".{database_path.name}.building")
    if temporary_path.exists():
        raise FileExistsError(f"Import work file already exists: {temporary_path}")

    stats: dict[str, int] = {
        "invalid_structured_values": 0,
        "movies_imported": 0,
        "movies_skipped": 0,
        "duplicate_movie_ids": 0,
        "credits_imported": 0,
        "credits_skipped": 0,
        "keywords_imported": 0,
        "keywords_skipped": 0,
        "links_imported": 0,
        "links_skipped": 0,
        "duplicate_movie_links": 0,
        "links_small_imported": 0,
        "links_small_already_present": 0,
        "links_small_skipped": 0,
        "ratings_imported": 0,
        "ratings_skipped": 0,
        "ratings_unmatched": 0,
        "ratings_small_imported": 0,
        "ratings_small_skipped": 0,
        "ratings_small_unmatched": 0,
    }

    csv.field_size_limit(2**31 - 1)
    connection = sqlite3.connect(temporary_path)
    completed = False
    try:
        connection.execute("PRAGMA journal_mode = OFF")
        connection.execute("PRAGMA synchronous = OFF")
        connection.execute("PRAGMA temp_store = MEMORY")
        with connection:
            connection.executescript(SCHEMA)
            import_movies(connection, movies_path, stats)
            import_credits(connection, credits_path, stats)
            import_keywords(connection, keywords_path, stats)
            movie_map = import_links(connection, links_path, stats)
            if links_small_path is not None:
                import_additional_links(
                    connection, links_small_path, movie_map, stats
                )
            import_ratings(connection, ratings_path, "ratings", movie_map, stats)
            import_ratings(
                connection, ratings_small_path, "ratings_small", movie_map, stats
            )
            for table, source in (
                ("ratings", "full"),
                ("ratings_small", "small"),
            ):
                connection.execute(
                    f"""
                    INSERT INTO ratings_summary
                        (tmdb_id, source, average_rating, rating_count)
                    SELECT l.tmdb_id, ?, AVG(r.rating), COUNT(*)
                    FROM {table} AS r
                    JOIN links AS l ON l.movie_id = r.movie_id
                    WHERE l.tmdb_id IS NOT NULL
                    GROUP BY l.tmdb_id
                    """,
                    (source,),
                )
            build_search_index(connection)
            add_indexes(connection)
            connection.execute("PRAGMA user_version = 1")
            connection.execute("ANALYZE")
        connection.close()
        os.replace(temporary_path, database_path)
        completed = True
    finally:
        if not completed:
            connection.close()
            temporary_path.unlink(missing_ok=True)

    return stats


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Import the MovieLens/TMDb CSV files into a local SQLite catalog."
    )
    parser.add_argument("--movies", type=Path, required=True)
    parser.add_argument("--credits", type=Path, required=True)
    parser.add_argument("--keywords", type=Path, required=True)
    parser.add_argument("--ratings", type=Path, required=True)
    parser.add_argument("--ratings-small", type=Path, required=True)
    parser.add_argument("--links", type=Path, required=True)
    parser.add_argument(
        "--links-small",
        type=Path,
        help="Optional additional MovieLens links for the small ratings dataset.",
    )
    parser.add_argument("--database", type=Path, default=DATABASE_PATH)
    parser.add_argument(
        "--replace",
        action="store_true",
        help="Replace an existing catalog after the new database is built.",
    )
    args = parser.parse_args()

    stats = create_database(
        movies_path=args.movies,
        credits_path=args.credits,
        keywords_path=args.keywords,
        ratings_path=args.ratings,
        ratings_small_path=args.ratings_small,
        links_path=args.links,
        database_path=args.database,
        links_small_path=args.links_small,
        replace=args.replace,
    )
    print(f"Catalog database created at {args.database.resolve()}")
    for name, count in stats.items():
        print(f"{name}: {count:,}")


if __name__ == "__main__":
    main()
