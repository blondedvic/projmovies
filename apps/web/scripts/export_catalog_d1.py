from __future__ import annotations

import argparse
import math
import sqlite3
from pathlib import Path
from typing import Any


DATABASE_PATH = Path(__file__).resolve().parents[1] / ".data" / "projmovie.sqlite"
OUTPUT_PATH = DATABASE_PATH.with_name("projmovie-d1.sql")
TABLES = ("movies", "credits", "keywords", "links", "ratings_summary", "movie_search")
DELETE_ORDER = ("movie_search", "ratings_summary", "links", "keywords", "credits", "movies")


def sql_literal(value: Any) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("Catalog contains a non-finite floating-point value.")
        return repr(value)
    if isinstance(value, bytes):
        return f"X'{value.hex()}'"
    if isinstance(value, str):
        if "\0" in value:
            raise ValueError("Catalog contains a text value with a NUL character.")
        return "'" + value.replace("'", "''") + "'"
    raise TypeError(f"Unsupported catalog value: {type(value).__name__}")


def export_catalog(database_path: Path, output_path: Path) -> int:
    if not database_path.is_file():
        raise FileNotFoundError(f"Catalog database not found: {database_path}")

    connection = sqlite3.connect(f"file:{database_path}?mode=ro", uri=True)
    try:
        existing_tables = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type IN ('table', 'view')"
            )
        }
        missing_tables = sorted(set(TABLES) - existing_tables)
        if missing_tables:
            raise ValueError(
                "Catalog database is missing required tables: "
                + ", ".join(missing_tables)
            )

        output_path.parent.mkdir(parents=True, exist_ok=True)
        statement_count = 0
        with output_path.open("w", encoding="utf-8", newline="\n") as output:
            output.write("-- Generated catalog data for the Cloudflare D1 schema.\n")
            for table in DELETE_ORDER:
                output.write(f'DELETE FROM "{table}";\n')

            for table in TABLES:
                columns = [
                    row[1] for row in connection.execute(f'PRAGMA table_info("{table}")')
                ]
                if not columns:
                    raise ValueError(f"Catalog table has no columns: {table}")
                column_sql = ", ".join(f'"{column}"' for column in columns)
                select_sql = ", ".join(f'"{column}"' for column in columns)
                cursor = connection.execute(
                    f'SELECT {select_sql} FROM "{table}"'
                )
                for row in cursor:
                    values = ", ".join(sql_literal(value) for value in row)
                    output.write(
                        f'INSERT INTO "{table}" ({column_sql}) VALUES ({values});\n'
                    )
                    statement_count += 1
    finally:
        connection.close()

    return statement_count


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export the local movie catalog data for Cloudflare D1."
    )
    parser.add_argument("--database", type=Path, default=DATABASE_PATH)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    args = parser.parse_args()

    statement_count = export_catalog(args.database, args.output)
    print(f"Exported {statement_count:,} rows to {args.output.resolve()}")


if __name__ == "__main__":
    main()
