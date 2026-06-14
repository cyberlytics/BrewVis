import { useState } from "react"

const API_URL = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod"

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
    const [email,  setEmail]  = useState("")
    const [status, setStatus] = useState(null)

    async function sendMail() {
        if (!email) return
        setStatus("sending")
        const res = await fetch(`${API_URL}/mail`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: idToken },
            body: JSON.stringify({
                to: email,
                subject: "BrewVis Testmail",
                message: "Das ist eine Testmail von BrewVis.",
            }),
        })
        setStatus(res.ok ? "ok" : "error")
    }

    //status zurücksetzen wenn email geändert wird
    function handleEmailChange(e) {
        setEmail(e.target.value)
        if (status) setStatus(null)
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
                    Testmail an eine beliebige Adresse senden
                </div>

                <label style={{ fontSize: 12, fontFamily: C.mono, color: C.textMuted, display: "block", marginBottom: 6 }}>
                    Empfänger
                </label>
                <input
                    type="email"
                    value={email}
                    onChange={handleEmailChange}
                    placeholder="beispiel@mail.de"
                    style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: `1px solid ${C.border}`,
                        fontSize: 13,
                        fontFamily: C.mono,
                        color: C.text,
                        background: C.bg,
                        outline: "none",
                        marginBottom: 12,
                        boxSizing: "border-box",
                    }}
                />

                <button
                    onClick={sendMail}
                    disabled={status === "sending" || !email}
                    style={{
                        padding: "7px 16px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontFamily: C.mono,
                        background: (!email || status === "sending") ? C.tealLight : C.teal,
                        color: (!email || status === "sending") ? C.teal : "#fff",
                        border: `1px solid ${C.tealBorder}`,
                        cursor: (!email || status === "sending") ? "not-allowed" : "pointer",
                    }}
                >
                    {status === "sending" ? "Sende..." : "Testmail senden"}
                </button>

                {status === "ok" && (
                    <div style={{ marginTop: 10, fontSize: 12, fontFamily: C.mono, color: C.teal }}>
                        gesendet an {email} ✓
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

export default function EmailTest({ idToken }) {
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
