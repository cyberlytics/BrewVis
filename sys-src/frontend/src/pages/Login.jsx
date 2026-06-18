import { useState } from "react"

/*
  Login.jsx – Anmeldeseite
  Authentifiziert direkt gegen AWS Cognito, kein eigener Backend-Umweg nötig.
  IdToken wird nach oben an App.jsx weitergegeben.
*/

const COGNITO_CLIENT_ID = "7fp8dhsikfjdkmj84mg9v893qd"
const COGNITO_REGION    = "eu-central-1"

const C = {
    bg:        "#f8f9fa",
    surface:   "#ffffff",
    border:    "#e5e7eb",
    text:      "#111827",
    textMuted: "#6b7280",
    teal:      "#0d9488",
    tealLight: "#f0fdfa",
    tealBorder:"#99f6e4",
    red:       "#dc2626",
    mono:      "'DM Mono', monospace",
    sans:      "'DM Sans', sans-serif",
}

export default function Login({ onLoginSuccess }) {
    const [username, setUsername] = useState("")
    const [password, setPassword] = useState("")
    const [error,    setError]    = useState("")
    const [loading,  setLoading]  = useState(false)

    async function handleLogin() {
        setError("")
        setLoading(true)

        try {
            const response = await fetch(
                `https://cognito-idp.${COGNITO_REGION}.amazonaws.com/`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-amz-json-1.1",
                        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
                    },
                    body: JSON.stringify({
                        AuthFlow: "USER_PASSWORD_AUTH",
                        ClientId: COGNITO_CLIENT_ID,
                        AuthParameters: {
                            USERNAME: username,
                            PASSWORD: password,
                        },
                    }),
                }
            )

            const data = await response.json()

            if (response.ok && data.AuthenticationResult) {
                onLoginSuccess(data.AuthenticationResult.IdToken)
            } else {
                setError(data.message || "Login fehlgeschlagen.")
            }
        } catch (err) {
            setError("Netzwerkfehler: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    function handleKeyDown(e) {
        if (e.key === "Enter") handleLogin()
    }

    //shared input style damit ich nicht zweimal dasselbe tippen muss
    const inputStyle = {
        width: "100%",
        padding: "9px 12px",
        border: `1px solid ${C.border}`,
        borderRadius: 8,
        fontSize: 14,
        fontFamily: C.sans,
        color: C.text,
        background: C.bg,
        outline: "none",
        boxSizing: "border-box",
        //das outline:none reicht nicht immer, manche browser setzen trotzdem nen rand
        WebkitAppearance: "none",
        MozAppearance: "none",
        appearance: "none",
        boxShadow: "none",
    }

    return (
        <div style={{
            minHeight: "100vh",
            background: C.bg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: C.sans,
            margin: 0,
            padding: 0,
        }}>
            <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
            <style>{`* { box-sizing: border-box; margin: 0; padding: 0; } body, html { background: ${C.bg}; }`}</style>

            <div style={{
                background: C.surface,
                border: `1px solid ${C.border}`,
                borderRadius: 14,
                padding: "36px 32px",
                width: "100%",
                maxWidth: 360,
                boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
            }}>
                <div style={{ marginBottom: 28 }}>
                    <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", color: C.text }}>
                        Brew<span style={{ color: C.teal }}>Vis</span>
                    </div>
                    <div style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>
                        Brauerei Monitoring
                    </div>
                </div>

                <div style={{ marginBottom: 12 }}>
                    <label style={{ fontSize: 12, color: C.textMuted, display: "block", marginBottom: 5, fontFamily: C.mono }}>
                        Benutzername
                    </label>
                    <input
                        type="text"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="admin"
                        style={inputStyle}
                    />
                </div>

                <div style={{ marginBottom: 20 }}>
                    <label style={{ fontSize: 12, color: C.textMuted, display: "block", marginBottom: 5, fontFamily: C.mono }}>
                        Passwort
                    </label>
                    <input
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="••••••••"
                        style={inputStyle}
                    />
                </div>

                {error && (
                    <div style={{
                        fontSize: 12,
                        color: C.red,
                        background: "#fef2f2",
                        border: "1px solid #fca5a5",
                        borderRadius: 8,
                        padding: "8px 12px",
                        marginBottom: 16,
                        fontFamily: C.mono,
                    }}>
                        {error}
                    </div>
                )}

                <button
                    onClick={handleLogin}
                    disabled={loading}
                    style={{
                        width: "100%",
                        padding: "10px",
                        background: loading ? C.tealLight : C.teal,
                        color: loading ? C.teal : "#ffffff",
                        border: `1px solid ${C.tealBorder}`,
                        borderRadius: 8,
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: loading ? "not-allowed" : "pointer",
                        fontFamily: C.sans,
                        transition: "all 0.15s",
                        outline: "none",
                        boxShadow: "none",
                    }}
                >
                    {loading ? "Anmelden …" : "Anmelden"}
                </button>
            </div>
        </div>
    )
}
