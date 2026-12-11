from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd
from pydantic import ValidationError

from app.config import PROJECT_ROOT
from app.schemas.predictions import EngineeredFeatureStep, FEATURE_ORDER


TIMESTAMP_COLUMN = "timestamp"
EXPECTED_INTERVAL = pd.Timedelta(minutes=10)
DEFAULT_HISTORY_PATH = PROJECT_ROOT / "data" / "processed" / "aggregate_feature_history.csv"
EXPECTED_COLUMNS = (TIMESTAMP_COLUMN, *FEATURE_ORDER)


class HistoricalFeatureProviderError(ValueError):
    pass


@dataclass(frozen=True)
class HistoricalFeatureHistory:
    history: list[EngineeredFeatureStep]
    history_start: datetime
    history_end: datetime


class HistoricalFeatureProvider:
    def __init__(self, csv_path: Path | str | None = None) -> None:
        self.csv_path = Path(csv_path) if csv_path is not None else DEFAULT_HISTORY_PATH

    def load_latest(self) -> HistoricalFeatureHistory:
        if not self.csv_path.is_file():
            raise FileNotFoundError(
                f"Historical feature dataset is missing: {self.csv_path}"
            )

        try:
            frame = pd.read_csv(self.csv_path)
        except (
            OSError,
            UnicodeDecodeError,
            pd.errors.EmptyDataError,
            pd.errors.ParserError,
        ) as exc:
            raise HistoricalFeatureProviderError(
                f"Could not read historical feature dataset: {self.csv_path}"
            ) from exc

        if tuple(frame.columns) != EXPECTED_COLUMNS:
            raise HistoricalFeatureProviderError(
                f"Historical feature dataset must contain exactly these columns in order: "
                f"{', '.join(EXPECTED_COLUMNS)}"
            )
        if len(frame) < 12:
            raise HistoricalFeatureProviderError(
                f"Historical feature dataset must contain at least 12 rows; "
                f"found {len(frame)}"
            )
        if frame[TIMESTAMP_COLUMN].isna().any():
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains missing timestamps."
            )

        try:
            timestamps = pd.to_datetime(
                frame[TIMESTAMP_COLUMN],
                errors="raise",
            )
        except (TypeError, ValueError) as exc:
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains invalid timestamps."
            ) from exc

        if timestamps.duplicated().any():
            raise HistoricalFeatureProviderError(
                "Historical feature timestamps contain duplicates."
            )
        if not timestamps.is_monotonic_increasing:
            raise HistoricalFeatureProviderError(
                "Historical feature timestamps are out of order."
            )

        intervals = timestamps.diff().dropna()
        if len(intervals) and not intervals.eq(EXPECTED_INTERVAL).all():
            raise HistoricalFeatureProviderError(
                "Historical feature timestamps must be exactly 10 minutes apart."
            )

        features = frame.loc[:, list(FEATURE_ORDER)]
        if features.isna().any().any():
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains missing feature values."
            )

        try:
            numeric_features = features.apply(pd.to_numeric, errors="raise")
            values = numeric_features.to_numpy(dtype=np.float64)
        except (TypeError, ValueError) as exc:
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains invalid feature values."
            ) from exc
        if not np.isfinite(values).all():
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains non-finite feature values."
            )

        latest = frame.iloc[-12:].copy()
        latest_timestamps = timestamps.iloc[-12:]

        try:
            history = [
                EngineeredFeatureStep(
                    **{
                        column: numeric_features.iloc[index][column]
                        for column in FEATURE_ORDER
                    }
                )
                for index in latest.index
            ]
        except ValidationError as exc:
            raise HistoricalFeatureProviderError(
                "Historical feature dataset contains invalid aggregate features."
            ) from exc

        history_start = latest_timestamps.iloc[0].to_pydatetime()
        history_end = latest_timestamps.iloc[-1].to_pydatetime()
        return HistoricalFeatureHistory(
            history=history,
            history_start=history_start,
            history_end=history_end,
        )

    def get_latest_12(self) -> HistoricalFeatureHistory:
        return self.load_latest()

    def get_latest_history(self) -> HistoricalFeatureHistory:
        return self.load_latest()


def load_historical_features(
    csv_path: Path | str | None = None,
) -> HistoricalFeatureHistory:
    return HistoricalFeatureProvider(csv_path=csv_path).load_latest()
