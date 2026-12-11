import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from app.schemas.predictions import EngineeredFeatureStep

logger = logging.getLogger(__name__)


class ModelUnavailableError(RuntimeError):
    pass


class PredictionInferenceError(RuntimeError):
    pass


class PredictionService:
    def __init__(self, model_dir: Path) -> None:
        self.model_dir = model_dir
        self._model: Any | None = None
        self._x_scaler: Any | None = None
        self._y_scaler: Any | None = None

    def ensure_loaded(self) -> None:
        self._load_artifacts()

    def _load_artifacts(self) -> None:
        if self._model is not None:
            return

        model_path = self.model_dir / "aggregate_ann_model.keras"
        x_scaler_path = self.model_dir / "aggregate_X_scaler.pkl"
        y_scaler_path = self.model_dir / "aggregate_y_scaler.pkl"
        missing = [path.name for path in (model_path, x_scaler_path, y_scaler_path) if not path.is_file()]
        if missing:
            raise ModelUnavailableError(
                f"Required ANN artifact(s) are missing: {', '.join(missing)}"
            )

        try:
            import tensorflow as tf

            model = tf.keras.models.load_model(model_path, compile=False)
            x_scaler = joblib.load(x_scaler_path)
            y_scaler = joblib.load(y_scaler_path)
        except (ImportError, ModuleNotFoundError, OSError, TypeError, ValueError, RuntimeError) as exc:
            logger.exception("Could not load compatible ANN artifacts")
            raise ModelUnavailableError(
                "ANN model loading failed. Install a compatible TensorFlow runtime and "
                "verify the saved model and scalers."
            ) from exc

        try:
            input_shape = tuple(model.input_shape)
            output_shape = tuple(model.output_shape)
        except (AttributeError, TypeError) as exc:
            raise ModelUnavailableError(
                "Loaded ANN does not expose a compatible input and output shape."
            ) from exc
        if input_shape[1:] != (12, 12) or output_shape[1:] != (2,):
            raise ModelUnavailableError(
                f"ANN shape mismatch: expected (None, 12, 12) -> (None, 2), "
                f"got {input_shape} -> {output_shape}"
            )
        if (
            getattr(x_scaler, "n_features_in_", None) != 12
            or getattr(y_scaler, "n_features_in_", None) != 2
        ):
            raise ModelUnavailableError(
                "Saved scalers are incompatible: expected 12 input and 2 output features."
            )

        self._model = model
        self._x_scaler = x_scaler
        self._y_scaler = y_scaler

    def forecast(self, history: list[EngineeredFeatureStep]) -> tuple[float, float]:
        if len(history) != 12:
            raise ValueError("Exactly 12 historical feature steps are required.")
        self._load_artifacts()

        values = np.asarray([step.as_ordered_values() for step in history], dtype=np.float64)
        if values.shape != (12, 12) or not np.isfinite(values).all():
            raise ValueError("Forecast input must contain 12 finite steps of 12 features.")

        try:
            scaled = self._x_scaler.transform(values)
            output = self._model.predict(np.asarray(scaled)[np.newaxis, :, :], verbose=0)
            output = np.asarray(output)
            if output.shape != (1, 2) or not np.isfinite(output).all():
                raise PredictionInferenceError(
                    f"ANN returned an invalid output shape or non-finite value: {output.shape}"
                )
            result = self._y_scaler.inverse_transform(output)
        except (OSError, RuntimeError, TypeError, ValueError) as exc:
            if isinstance(exc, PredictionInferenceError):
                raise
            logger.exception("ANN inference failed")
            raise PredictionInferenceError("ANN inference failed.") from exc

        if result.shape != (1, 2) or not np.isfinite(result).all():
            raise PredictionInferenceError("Inverse-scaled ANN output is invalid.")
        return float(result[0, 0]), float(result[0, 1])
