export default function View3D({ onSwitchDashboard }) {
  return (
    <div style={{ minHeight: "100vh", background: "#f8f9fa", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16, fontFamily: "sans-serif" }}>
      <div style={{ fontSize: 14, color: "#6b7280" }}>3D-Ansicht – kommt noch</div>
      <button
        onClick={onSwitchDashboard}
        style={{ padding: "6px 16px", borderRadius: 8, border: "1px solid #e5e7eb", background: "white", cursor: "pointer", fontSize: 13 }}
      >
        Zurück zum Dashboard
      </button>
    </div>
  )
}
