// Visible inline checkbox + label, e.g. "[x] Employee is active".
// Uses a native checkbox with inline styles so it can never be hidden by the custom field styles.
export default function CheckboxField({ name, checked, onChange, label, disabled = false }) {
  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        cursor: disabled ? "not-allowed" : "pointer",
        fontSize: "0.9rem",
        userSelect: "none",
      }}
    >
      <input
        type="checkbox"
        name={name}
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        style={{
          position: "static",
          opacity: 1,
          width: "18px",
          height: "18px",
          margin: 0,
          flexShrink: 0,
          cursor: "inherit",
          accentColor: "var(--color-brand, #0f9488)",
        }}
      />
      <span>{label}</span>
    </label>
  );
}
