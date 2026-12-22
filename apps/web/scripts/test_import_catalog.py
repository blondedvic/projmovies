import csv
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from export_catalog_d1 import export_catalog
from import_catalog import create_database


class CatalogImporterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.directory = Path(self.temporary_directory.name)

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()

    def write_csv(self, name: str, headers: list[str], rows: list[dict[str, str]]) -> Path:
        path = self.directory / name
        with path.open("w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=headers)
            writer.writeheader()
            writer.writerows(rows)
        return path

    def test_imports_catalog_and_joins_full_and_small_ratings(self) -> None:
        movie = {
            "adult": "False",
            "belongs_to_collection": "",
            "budget": "1000",
            "genres": "[{'id': 12, 'name': 'Adventure'}]",
            "homepage": "",
            "imdb_id": "tt0000862",
            "original_language": "en",
            "original_title": "Test Film",
            "overview": "A test story.",
            "popularity": "4.5",
            "poster_path": "/test.jpg",
            "production_companies": "[]",
            "production_countries": "[]",
            "release_date": "2020-01-02",
            "revenue": "5000",
            "runtime": "90",
            "spoken_languages": "[]",
            "status": "Released",
            "tagline": "",
            "title": "Test Film",
            "video": "False",
            "vote_average": "7.0",
            "vote_count": "10",
            "id": "862",
        }
        movie_headers = list(movie)
        files = {
            "movies": self.write_csv("movies.csv", movie_headers, [movie]),
            "credits": self.write_csv(
                "credits.csv",
                ["cast", "crew", "id"],
                [
                    {
                        "cast": "[{'name': 'Test Actor', 'character': 'Hero'}]",
                        "crew": "[{'name': 'Test Director', 'job': 'Director'}]",
                        "id": "862",
                    }
                ],
            ),
            "keywords": self.write_csv(
                "keywords.csv",
                ["id", "keywords"],
                [{"id": "862", "keywords": "[{'id': 1, 'name': 'testing'}]"}],
            ),
            "links": self.write_csv(
                "links.csv",
                ["movieId", "imdbId", "tmdbId"],
                [{"movieId": "10", "imdbId": "0000862", "tmdbId": "862"}],
            ),
            "links_small": self.write_csv(
                "links_small.csv",
                ["movieId", "imdbId", "tmdbId"],
                [{"movieId": "11", "imdbId": "0000862", "tmdbId": "862"}],
            ),
            "ratings": self.write_csv(
                "ratings.csv",
                ["userId", "movieId", "rating", "timestamp"],
                [
                    {"userId": "1", "movieId": "10", "rating": "4.0", "timestamp": "100"},
                    {"userId": "2", "movieId": "10", "rating": "5.0", "timestamp": "200"},
                    {"userId": "3", "movieId": "99", "rating": "3.0", "timestamp": "300"},
                ],
            ),
            "ratings_small": self.write_csv(
                "ratings_small.csv",
                ["userId", "movieId", "rating", "timestamp"],
                [
                    {"userId": "4", "movieId": "10", "rating": "3.5", "timestamp": "400"},
                    {"userId": "5", "movieId": "11", "rating": "4.5", "timestamp": "500"},
                ],
            ),
        }
        database_path = self.directory / "catalog.sqlite"

        stats = create_database(
            movies_path=files["movies"],
            credits_path=files["credits"],
            keywords_path=files["keywords"],
            ratings_path=files["ratings"],
            ratings_small_path=files["ratings_small"],
            links_path=files["links"],
            database_path=database_path,
            links_small_path=files["links_small"],
        )

        with sqlite3.connect(database_path) as connection:
            movie_row = connection.execute(
                "SELECT title, genres FROM movies WHERE tmdb_id = 862"
            ).fetchone()
            full_summary = connection.execute(
                "SELECT average_rating, rating_count FROM ratings_summary "
                "WHERE tmdb_id = 862 AND source = 'full'"
            ).fetchone()
            small_summary = connection.execute(
                "SELECT average_rating, rating_count FROM ratings_summary "
                "WHERE tmdb_id = 862 AND source = 'small'"
            ).fetchone()
            credits = connection.execute(
                "SELECT cast_json, crew_json FROM credits WHERE tmdb_id = 862"
            ).fetchone()
            search_result = connection.execute(
                "SELECT tmdb_id FROM movie_search WHERE movie_search MATCH ?",
                ('"director"*',),
            ).fetchone()
            raw_rating_count = connection.execute(
                "SELECT COUNT(*) FROM ratings"
            ).fetchone()[0]
            supplemental_link = connection.execute(
                "SELECT tmdb_id FROM links WHERE movie_id = 11"
            ).fetchone()

        self.assertEqual(movie_row[0], "Test Film")
        self.assertEqual(json.loads(movie_row[1])[0]["name"], "Adventure")
        self.assertEqual(full_summary, (4.5, 2))
        self.assertEqual(small_summary, (4.0, 2))
        self.assertEqual(json.loads(credits[0])[0]["name"], "Test Actor")
        self.assertEqual(json.loads(credits[1])[0]["name"], "Test Director")
        self.assertEqual(search_result[0], "862")
        self.assertEqual(supplemental_link[0], 862)
        self.assertEqual(raw_rating_count, 3)
        self.assertEqual(stats["ratings_unmatched"], 1)
        self.assertEqual(stats["links_small_imported"], 1)
        self.assertTrue(database_path.is_file())

        d1_dump = self.directory / "catalog-d1.sql"
        exported_rows = export_catalog(database_path, d1_dump)
        dump_text = d1_dump.read_text(encoding="utf-8")
        self.assertGreater(exported_rows, 0)
        self.assertNotIn('INSERT INTO "ratings" ', dump_text)
        self.assertNotIn('INSERT INTO "ratings_small" ', dump_text)

        d1_database = self.directory / "catalog-d1.sqlite"
        with sqlite3.connect(d1_database) as connection:
            migration = (
                Path(__file__).resolve().parents[1]
                / "migrations"
                / "0001_catalog.sql"
            )
            connection.executescript(migration.read_text(encoding="utf-8"))
            connection.executescript(dump_text)
            imported_movie = connection.execute(
                "SELECT title FROM movies WHERE tmdb_id = 862"
            ).fetchone()
            imported_search = connection.execute(
                "SELECT tmdb_id FROM movie_search WHERE movie_search MATCH ?",
                ('"director"*',),
            ).fetchone()

        self.assertEqual(imported_movie[0], "Test Film")
        self.assertEqual(imported_search[0], "862")


if __name__ == "__main__":
    unittest.main()
