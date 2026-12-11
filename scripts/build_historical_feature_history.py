from __future__ import annotations

import csv
import tempfile
from collections.abc import Iterator
from contextlib import ExitStack
from pathlib import Path

import numpy as np
import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_ROOT / "data" / "raw"
OUTPUT_PATH = PROJECT_ROOT / "data" / "processed" / "aggregate_feature_history.csv"

TIMESTAMP_COLUMN = "index"
SENSOR_COLUMN_COUNT = 3312
CHUNK_SIZE = 500
EXPECTED_ROW_COUNT = 50573
EXPECTED_INTERVAL = pd.Timedelta(minutes=10)

INPUT_FILES = (
    ("inlet", RAW_DIR / "Marconi_A2_Inlet_Air_Temp.csv.gz"),
    ("outlet", RAW_DIR / "Marconi_A2_Outlet_Air_Temp.csv.gz"),
    ("power", RAW_DIR / "Marconi_A2_Power_Consumption.csv.gz"),
)

FEATURE_ORDER = (
    "inlet_mean",
    "inlet_std",
    "inlet_min",
    "inlet_max",
    "outlet_mean",
    "outlet_std",
    "outlet_min",
    "outlet_max",
    "power_mean",
    "power_std",
    "power_min",
    "power_max",
)
OUTPUT_COLUMNS = ("timestamp", *FEATURE_ORDER)


def validate_source_headers() -> None:
    for _, path in INPUT_FILES:
        if not path.is_file():
            raise FileNotFoundError(f"Required source dataset is missing: {path}")

        columns = pd.read_csv(path, compression="gzip", nrows=0).columns
        if not len(columns) or columns[0] != TIMESTAMP_COLUMN:
            raise ValueError(
                f"{path.name} must start with the {TIMESTAMP_COLUMN!r} timestamp column."
            )
        if len(columns) - 1 != SENSOR_COLUMN_COUNT:
            raise ValueError(
                f"{path.name} has {len(columns) - 1} sensor columns; "
                f"expected {SENSOR_COLUMN_COUNT}."
            )


def aggregate_chunk(chunk: pd.DataFrame, prefix: str, path: Path) -> pd.DataFrame:
    if not len(chunk.columns) or chunk.columns[0] != TIMESTAMP_COLUMN:
        raise ValueError(
            f"{path.name} must start with the {TIMESTAMP_COLUMN!r} timestamp column."
        )

    sensor_data = chunk.drop(columns=[TIMESTAMP_COLUMN])
    if len(sensor_data.columns) != SENSOR_COLUMN_COUNT:
        raise ValueError(
            f"{path.name} chunk has {len(sensor_data.columns)} sensor columns; "
            f"expected {SENSOR_COLUMN_COUNT}."
        )

    return pd.DataFrame(
        {
            "timestamp": pd.to_datetime(chunk[TIMESTAMP_COLUMN], errors="raise"),
            f"{prefix}_mean": sensor_data.mean(axis=1),
            f"{prefix}_std": sensor_data.std(axis=1, ddof=1),
            f"{prefix}_min": sensor_data.min(axis=1),
            f"{prefix}_max": sensor_data.max(axis=1),
        }
    )


def next_aggregate_chunk(
    reader: Iterator[pd.DataFrame], prefix: str, path: Path
) -> pd.DataFrame | None:
    chunk = next(reader, None)
    if chunk is None:
        return None
    return aggregate_chunk(chunk, prefix, path)


def validate_output(path: Path) -> tuple[int, pd.Timestamp, pd.Timestamp]:
    with path.open("r", encoding="utf-8", newline="") as stream:
        header = next(csv.reader(stream), [])
    if tuple(header) != OUTPUT_COLUMNS:
        raise ValueError(f"Unexpected output columns: {header}")

    row_count = 0
    previous_timestamp: pd.Timestamp | None = None
    first_timestamp: pd.Timestamp | None = None
    last_timestamp: pd.Timestamp | None = None

    for chunk in pd.read_csv(path, parse_dates=["timestamp"], chunksize=CHUNK_SIZE):
        timestamps = chunk["timestamp"]
        features = chunk.loc[:, list(FEATURE_ORDER)]

        if timestamps.isna().any():
            raise ValueError("The output contains a missing or invalid timestamp.")
        if features.isna().any().any():
            raise ValueError("The output contains missing feature values.")
        if not np.isfinite(features.to_numpy(dtype=np.float64)).all():
            raise ValueError("The output contains non-finite feature values.")
        if not timestamps.is_monotonic_increasing:
            raise ValueError("Output timestamps are not increasing.")
        if len(timestamps) > 1 and not timestamps.diff().iloc[1:].eq(
            EXPECTED_INTERVAL
        ).all():
            raise ValueError("Output timestamps are not exactly 10 minutes apart.")
        if (
            previous_timestamp is not None
            and timestamps.iloc[0] - previous_timestamp != EXPECTED_INTERVAL
        ):
            raise ValueError("Output timestamps are not exactly 10 minutes apart.")

        if first_timestamp is None:
            first_timestamp = timestamps.iloc[0]
        previous_timestamp = timestamps.iloc[-1]
        last_timestamp = previous_timestamp
        row_count += len(chunk)

    if row_count != EXPECTED_ROW_COUNT:
        raise ValueError(
            f"Output has {row_count} rows; expected {EXPECTED_ROW_COUNT}."
        )
    if first_timestamp is None or last_timestamp is None:
        raise ValueError("The output contains no feature history.")

    return row_count, first_timestamp, last_timestamp


def build_feature_history() -> tuple[int, pd.Timestamp, pd.Timestamp]:
    validate_source_headers()
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="",
            dir=OUTPUT_PATH.parent,
            prefix=".aggregate_feature_history.",
            suffix=".tmp",
            delete=False,
        ) as output_stream:
            temporary_path = Path(output_stream.name)
            rows_written = 0

            with ExitStack() as stack:
                readers = [
                    stack.enter_context(
                        pd.read_csv(
                            path,
                            compression="gzip",
                            chunksize=CHUNK_SIZE,
                        )
                    )
                    for _, path in INPUT_FILES
                ]

                while True:
                    inlet = next_aggregate_chunk(readers[0], *INPUT_FILES[0])
                    outlet = next_aggregate_chunk(readers[1], *INPUT_FILES[1])
                    power = next_aggregate_chunk(readers[2], *INPUT_FILES[2])

                    if inlet is None and outlet is None and power is None:
                        break
                    if inlet is None or outlet is None or power is None:
                        raise ValueError(
                            "The source datasets contain different numbers of rows."
                        )

                    if not inlet["timestamp"].equals(outlet["timestamp"]) or not inlet[
                        "timestamp"
                    ].equals(power["timestamp"]):
                        raise ValueError(
                            "Source timestamps do not align at input row "
                            f"{rows_written + 1}."
                        )

                    combined = pd.concat(
                        (
                            inlet,
                            outlet.drop(columns=["timestamp"]),
                            power.drop(columns=["timestamp"]),
                        ),
                        axis=1,
                    )
                    combined = combined.loc[:, list(OUTPUT_COLUMNS)]
                    combined.to_csv(
                        output_stream,
                        index=False,
                        header=(rows_written == 0),
                    )
                    rows_written += len(combined)

        if temporary_path is None:
            raise RuntimeError("Could not create the temporary output file.")
        result = validate_output(temporary_path)
        temporary_path.replace(OUTPUT_PATH)
        temporary_path = None
        return result
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def main() -> None:
    row_count, first_timestamp, last_timestamp = build_feature_history()
    print(f"Output: {OUTPUT_PATH}")
    print(f"Shape: ({row_count}, {len(OUTPUT_COLUMNS)})")
    print(f"Feature column order: {', '.join(FEATURE_ORDER)}")
    print(
        "Timestamp range: "
        f"{first_timestamp.isoformat(sep=' ')} to {last_timestamp.isoformat(sep=' ')}"
    )
    print(
        "Validation passed: source timestamps aligned; output has 50,573 rows and "
        "13 columns; timestamps are strictly increasing at 10-minute intervals; "
        "feature values are present and finite."
    )


if __name__ == "__main__":
    main()
