import csv

import pytest

from app.schemas.predictions import FEATURE_ORDER
from app.services.historical_features import (
    HistoricalFeatureProvider,
    HistoricalFeatureProviderError,
)


TIMESTAMP_COLUMN = "timestamp"


def write_history(path, timestamps, feature_values=None):
    if feature_values is None:
        feature_values = {}
    defaults = {
        "inlet_mean": 25.0,
        "inlet_std": 1.0,
        "inlet_min": 20.0,
        "inlet_max": 30.0,
        "outlet_mean": 35.0,
        "outlet_std": 1.0,
        "outlet_min": 30.0,
        "outlet_max": 40.0,
        "power_mean": 250.0,
        "power_std": 10.0,
        "power_min": 200.0,
        "power_max": 300.0,
    }

    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=[TIMESTAMP_COLUMN, *FEATURE_ORDER])
        writer.writeheader()
        for index, timestamp in enumerate(timestamps):
            row = {TIMESTAMP_COLUMN: timestamp}
            for column in FEATURE_ORDER:
                row[column] = feature_values.get(column, defaults[column])
            writer.writerow(row)


def valid_timestamps(count=12, start="2019-01-14 18:10:00"):
    import pandas as pd

    timestamps = pd.date_range(start, periods=count, freq="10min")
    return [timestamp.strftime("%Y-%m-%d %H:%M:%S") for timestamp in timestamps]


def test_missing_csv(tmp_path):
    provider = HistoricalFeatureProvider(tmp_path / "missing.csv")

    with pytest.raises(FileNotFoundError, match="missing"):
        provider.load_latest()


@pytest.mark.parametrize(
    "columns",
    [
        [TIMESTAMP_COLUMN, *FEATURE_ORDER[:-1]],
        [TIMESTAMP_COLUMN, *reversed(FEATURE_ORDER)],
        [TIMESTAMP_COLUMN, *FEATURE_ORDER, "extra"],
    ],
)
def test_invalid_or_missing_columns(tmp_path, columns):
    csv_path = tmp_path / "history.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns)
        writer.writeheader()

    provider = HistoricalFeatureProvider(csv_path)

    with pytest.raises(HistoricalFeatureProviderError, match="exactly these columns"):
        provider.load_latest()


def test_fewer_than_12_rows(tmp_path):
    csv_path = tmp_path / "history.csv"
    write_history(csv_path, valid_timestamps(11))

    with pytest.raises(HistoricalFeatureProviderError, match="at least 12"):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_duplicate_timestamps(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    timestamps[-1] = timestamps[-2]
    write_history(csv_path, timestamps)

    with pytest.raises(HistoricalFeatureProviderError, match="duplicates"):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_out_of_order_timestamps(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    timestamps[-1], timestamps[-2] = timestamps[-2], timestamps[-1]
    write_history(csv_path, timestamps)

    with pytest.raises(HistoricalFeatureProviderError, match="out of order"):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_incorrect_10_minute_interval(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    timestamps[-1] = "2019-01-14 20:20:00"
    write_history(csv_path, timestamps)

    with pytest.raises(HistoricalFeatureProviderError, match="10 minutes"):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_first_interval_must_be_10_minutes(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    timestamps[1] = "2019-01-14 18:25:00"
    write_history(csv_path, timestamps)

    with pytest.raises(HistoricalFeatureProviderError, match="10 minutes"):
        HistoricalFeatureProvider(csv_path).load_latest()


@pytest.mark.parametrize("bad_value", ["", "not-a-number", "inf", "-inf"])
def test_missing_or_non_finite_feature_values(tmp_path, bad_value):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    feature_values = {FEATURE_ORDER[0]: bad_value}

    if bad_value == "":
        feature_values = {FEATURE_ORDER[0]: ""}
    write_history(csv_path, timestamps, feature_values)

    with pytest.raises(HistoricalFeatureProviderError):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_invalid_timestamp(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(12)
    timestamps[-1] = "not-a-timestamp"
    write_history(csv_path, timestamps)

    with pytest.raises(HistoricalFeatureProviderError, match="invalid timestamps"):
        HistoricalFeatureProvider(csv_path).load_latest()


def test_successful_latest_12_chronological_rows(tmp_path):
    csv_path = tmp_path / "history.csv"
    timestamps = valid_timestamps(15)
    write_history(csv_path, timestamps)

    result = HistoricalFeatureProvider(csv_path).load_latest()

    assert len(result.history) == 12
    assert all(
        isinstance(step, type(result.history[0]))
        for step in result.history
    )
    assert [step.as_ordered_values()[0] for step in result.history] == [25.0] * 12
    assert result.history_start.strftime("%Y-%m-%d %H:%M:%S") == timestamps[3]
    assert result.history_end.strftime("%Y-%m-%d %H:%M:%S") == timestamps[-1]
