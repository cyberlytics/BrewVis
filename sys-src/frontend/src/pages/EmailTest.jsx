import { useState } from "react"

const API_URL = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod"
const TEST_MAIL = "test@brewvis.de"

const C = {
    bg:        "#f8f9fa",
    surface:   "#ffffff",
    border:    "#e5e7eb",
    text:      "#111827",
    textMuted: "#6b7280",
    textFaint: "#9ca3af",
    teal:      "#0d9488",
    tealLight: "#f0fdfa",
    tealBorder:"#99f6e4",
    red:       "#dc2626",
    mono:      "'DM Mono', monospace",
    sans:      "'DM Sans', sans-serif",
}

function EinstellungenPage({ idToken }) {
    const [status, setStatus] = useState(null)

    async function sendMail() {
        setStatus("sending")
        const res = await fetch(`${API_URL}/mail`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: idToken },
            body: JSON.stringify({
                to: TEST_MAIL,
                subject: "BrewVis Testmail",
                message: "Das ist eine Testmail von BrewVis.",
            }),
        })
        setStatus(res.ok ? "ok" : "error")
    }

    return (
        <div style={{ maxWidth: 520, padding: "32px 24px", fontFamily: C.sans }}>
            <div style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 20 }}>
                Einstellungen
            </div>

            <div style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 12,
                padding: "20px",
            }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 4 }}>
                    E-Mail Benachrichtigungen
                </div>
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 16 }}>
                    Testmail an {TEST_MAIL} senden
                </div>

                <button
                    onClick={sendMail}
                    disabled={status === "sending"}
                    style={{
                        padding: "7px 16px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontFamily: C.mono,
                        background: status === "sending" ? C.tealLight : C.teal,
                        color: status === "sending" ? C.teal : "#fff",
                        border: `1px solid ${C.tealBorder}`,
                        cursor: status === "sending" ? "not-allowed" : "pointer",
                    }}
                >
                    {status === "sending" ? "Sende..." : "Testmail senden"}
                </button>

                {status === "ok" && (
                    <div style={{ marginTop: 10, fontSize: 12, fontFamily: C.mono, color: C.teal }}>
                        gesendet ✓
                    </div>
                )}
                {status === "error" && (
                    <div style={{ marginTop: 10, fontSize: 12, fontFamily: C.mono, color: C.red }}>
                        Fehler beim Senden
                    </div>
                )}
            </div>
        </div>
    )
}

//einfaches routing: settings oder zurück
export default function EmailTest({ idToken }) {
    const [page, setPage] = useState("settings")

    return (
        <div style={{ minHeight: "100vh", background: C.bg }}>
            <div style={{
                height: 50, borderBottom: `1px solid ${C.border}`,
                background: C.surface,
                display: "flex", alignItems: "center", padding: "0 24px", gap: 16,
            }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
          Brew<span style={{ color: C.teal }}>Vis</span>
        </span>
                <div style={{ width: 1, height: 16, background: C.border }} />
                <span style={{ fontSize: 12, fontFamily: C.mono, color: C.textMuted }}>
          Einstellungen
        </span>
            </div>

            <EinstellungenPage idToken={idToken} />
        </div>
    )
}
