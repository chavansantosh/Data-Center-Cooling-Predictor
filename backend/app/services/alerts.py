from sqlalchemy.orm import Session

from app.config import Settings
from app.database.models import CoolingAlert


def create_threshold_alert(
    db: Session,
    settings: Settings,
    *,
    source: str,
    metric: str,
    temperature_c: float,
    sensor_reading_id: int | None = None,
    prediction_id: int | None = None,
) -> CoolingAlert | None:
    if temperature_c >= settings.alert_critical_threshold_c:
        severity = "critical"
        threshold = settings.alert_critical_threshold_c
    elif temperature_c >= settings.alert_warning_threshold_c:
        severity = "warning"
        threshold = settings.alert_warning_threshold_c
    else:
        return None

    alert = CoolingAlert(
        source=source,
        metric=metric,
        measured_temperature_c=temperature_c,
        threshold_c=threshold,
        severity=severity,
        message=(
            f"{metric} reached {temperature_c:.2f} C, meeting the "
            f"{severity} threshold of {threshold:.2f} C."
        ),
        sensor_reading_id=sensor_reading_id,
        prediction_id=prediction_id,
    )
    db.add(alert)
    return alert
