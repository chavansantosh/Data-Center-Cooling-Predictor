import csv
from pathlib import Path

from app.schemas.predictions import EvaluationMetrics, ModelMetricsResponse


class MetricsReportError(RuntimeError):
    pass


def load_evaluation_metrics(path: Path) -> ModelMetricsResponse:
    if not path.is_file():
        raise MetricsReportError(f"Evaluation report not found: {path}")

    try:
        with path.open(newline="", encoding="utf-8-sig") as report:
            rows = {row["Forecast"]: row for row in csv.DictReader(report)}
        metrics_30 = rows["30min"]
        metrics_60 = rows["60min"]
        return ModelMetricsResponse(
            forecast_30min=EvaluationMetrics(
                mae=float(metrics_30["MAE"]),
                rmse=float(metrics_30["RMSE"]),
                r2=float(metrics_30["R2"]),
            ),
            forecast_60min=EvaluationMetrics(
                mae=float(metrics_60["MAE"]),
                rmse=float(metrics_60["RMSE"]),
                r2=float(metrics_60["R2"]),
            ),
            source=path.name,
        )
    except (KeyError, TypeError, ValueError) as exc:
        raise MetricsReportError(
            f"Evaluation report has an invalid format: {path}"
        ) from exc
