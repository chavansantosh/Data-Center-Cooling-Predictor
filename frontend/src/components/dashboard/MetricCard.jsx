export default function MetricCard({ label, value, unit }) {
  const formattedValue =
    typeof value === "number" && Number.isFinite(value)
      ? value.toFixed(3)
      : "—";

  return (
    <article className="metric-card">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{formattedValue}</p>
      <p className="metric-unit">{unit || "Temperature forecast evaluation"}</p>
    </article>
  );
}
