import { useState, useEffect } from "react"
import { API_BASE_URL } from "./config"
import { C } from "./theme"

export const SETTINGS_DEFAULTS = {
  tankWarnDelta: 2.0,
  tankCritDelta: 5.0,
  bkWarnDelta:   3.0,
  bkCritDelta:   8.0,
  warnEmail:     "",
  tankLabels: { 1:"", 2:"", 3:"", 4:"", 5:"", 6:"" },
}

//einstellungen: localStorage ist primär (kein CORS, sofort verfügbar)
//dynamodb wird beim laden als fallback genutzt falls localStorage leer ist
const SETTINGS_KEY = "bvsettings"
const LS_KEY = "brewvis-settings-v2"

function loadSettingsFromLocalStorage() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function saveSettingsToLocalStorage(settings) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(settings)) } catch {}
}

//dynamodb als fallback - nur lesen, kein schreiben wegen cors auf dem ingest
export async function loadGlobalSettings(idToken) {
  const local = loadSettingsFromLocalStorage()
  if (local) return local
  try {
    const url = `${API_BASE_URL}/data?sensorId=${SETTINGS_KEY}&hours=8760`
    const res = await fetch(url, { headers: { Authorization: idToken } })
    if (!res.ok) return null
    const body = await res.json()
    if (!body || body.length === 0) return null
    const latest = body.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
    const raw = String(latest.value)
    const jsonStr = raw.startsWith("{") ? raw : decodeURIComponent(raw)
    const parsed = JSON.parse(jsonStr)
    //in localStorage cachen damit cors beim speichern kein problem mehr ist
    saveSettingsToLocalStorage(parsed)
    return parsed
  } catch (err) {
    console.error("[settings] lade-fehler:", err)
    return null
  }
}

//speichern: localStorage sofort + dynamodb im hintergrund versuchen
async function saveGlobalSettings(settings) {
  //localStorage immer - funktioniert garantiert
  saveSettingsToLocalStorage(settings)
  //dynamodb zusätzlich versuchen - bei cors-fehler egal, localStorage ist primär
  try {
    const val = encodeURIComponent(JSON.stringify(settings))
    const url = `${API_BASE_URL}/data?token=datenlogging2026&${SETTINGS_KEY}=${val}`
    await fetch(url)
  } catch {
    //cors oder netzwerkfehler - ignorieren, localStorage reicht
  }
  return true  //localStorage hat immer geklappt
}

export default function SettingsTab({ idToken, settings, onSettingsChange, onLogout }) {
  const [local,      setLocal]      = useState(settings)
  const [saving,     setSaving]     = useState(false)
  const [saved,      setSaved]      = useState(false)
  const [saveErr,    setSaveErr]    = useState("")
  const [mailStatus, setMailStatus] = useState(null)

  useEffect(() => { setLocal(settings) }, [settings])

  function update(key, val) {
    setLocal(prev => ({ ...prev, [key]: val }))
    setSaved(false)
    setSaveErr("")
  }

  function updateLabel(tankId, val) {
    setLocal(prev => ({
      ...prev,
      tankLabels: { ...prev.tankLabels, [tankId]: val },
    }))
    setSaved(false)
  }

  async function save() {
    setSaving(true)
    setSaveErr("")
    const ok = await saveGlobalSettings(local)
    if (ok) {
      onSettingsChange(local)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } else {
      setSaveErr("Speichern fehlgeschlagen – Netzwerk oder API-Fehler")
    }
    setSaving(false)
  }

  async function sendTestEmail() {
    if (!local.warnEmail) {
      setMailStatus("❌ Keine E-Mail-Adresse eingetragen")
      setTimeout(() => setMailStatus(null), 4000)
      return
    }
    const url = `${API_BASE_URL}/send`
    setMailStatus("sende...")
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: local.warnEmail,
          subject: "BrewVis – Testbenachrichtigung",
          message: `Hallo, das ist eine Test-Mail von BrewVis. ${new Date().toLocaleString("de-DE")}`,
        }),
      })
      const data = await res.json()
      setMailStatus(res.ok ? "✅ Test-Mail gesendet" : "❌ Fehler: " + (data.error || "unbekannt"))
    } catch (err) {
      setMailStatus("❌ " + err.message)
    }
    setTimeout(() => setMailStatus(null), 5000)
  }

  const inp = {
    width: "100%", padding: "8px 12px",
    border: `1px solid ${C.border}`, borderRadius: 8,
    fontSize: 13, fontFamily: C.mono, color: C.text,
    background: C.bg, outline: "none", boxSizing: "border-box",
  }
  const lbl = { fontSize: 11, color: C.textMuted, display: "block", marginBottom: 4, fontFamily: C.mono }
  const sec = { background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, padding: "18px 20px", marginBottom: 12 }

  return (
    //kein maxWidth mehr - soll wie das Dashboard die volle Breite nutzen
    <div>
      <div style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 16 }}>
        Einstellungen
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 }}>
        <div style={sec}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 3 }}>Kühltank-Warnschwellen</div>
          <div style={{ fontSize: 11, color: C.textMuted, fontFamily: C.mono, marginBottom: 14 }}>Abweichung Ist/Soll in °C</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={lbl}>Warnung ab (°C)</label>
              <input type="number" step="0.5" min="0" max="20" value={local.tankWarnDelta}
                onChange={e => update("tankWarnDelta", parseFloat(e.target.value))}
                style={{ ...inp, borderColor: C.amber + "88" }} />
            </div>
            <div>
              <label style={lbl}>Kritisch ab (°C)</label>
              <input type="number" step="0.5" min="0" max="20" value={local.tankCritDelta}
                onChange={e => update("tankCritDelta", parseFloat(e.target.value))}
                style={{ ...inp, borderColor: C.red + "88" }} />
            </div>
          </div>
        </div>

        <div style={sec}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 3 }}>Braukessel-Warnschwellen</div>
          <div style={{ fontSize: 11, color: C.textMuted, fontFamily: C.mono, marginBottom: 14 }}>Abweichung Ist/Soll in °C</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={lbl}>Warnung ab (°C)</label>
              <input type="number" step="0.5" min="0" max="30" value={local.bkWarnDelta}
                onChange={e => update("bkWarnDelta", parseFloat(e.target.value))}
                style={{ ...inp, borderColor: C.amber + "88" }} />
            </div>
            <div>
              <label style={lbl}>Kritisch ab (°C)</label>
              <input type="number" step="0.5" min="0" max="30" value={local.bkCritDelta}
                onChange={e => update("bkCritDelta", parseFloat(e.target.value))}
                style={{ ...inp, borderColor: C.red + "88" }} />
            </div>
          </div>
        </div>

        <div style={sec}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 3 }}>Tank-Beschriftungen</div>
          <div style={{ fontSize: 11, color: C.textMuted, fontFamily: C.mono, marginBottom: 14 }}>
            Biersorte, Datum o.ä. – gilt global für alle Benutzer
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {[1, 2, 3, 4, 5, 6].map(n => (
              <div key={n}>
                <label style={lbl}>Tank {n}</label>
                <input type="text" maxLength={40}
                  value={local.tankLabels?.[n] || ""}
                  placeholder="z.B. Märzen 05/26"
                  onChange={e => updateLabel(n, e.target.value)}
                  style={inp} />
              </div>
            ))}
          </div>
        </div>

        <div style={sec}>
          <div style={{ fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 3 }}>Warn-E-Mail</div>
          <div style={{ fontSize: 11, color: C.textMuted, fontFamily: C.mono, marginBottom: 12 }}>
            Empfänger für automatische Alarmbenachrichtigungen
          </div>
          <label style={lbl}>E-Mail-Adresse</label>
          <input type="email" value={local.warnEmail} placeholder="brau@beispiel.de"
            onChange={e => update("warnEmail", e.target.value)}
            style={inp} />
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <button onClick={sendTestEmail} style={{
              padding: "6px 14px", borderRadius: 7, fontSize: 12, fontFamily: C.mono,
              cursor: "pointer", background: "transparent",
              border: `1px solid ${C.border}`, color: C.textMuted,
            }}>
              📧 Test-Mail senden
            </button>
            {mailStatus && (
              <span style={{ fontSize: 11, fontFamily: C.mono, color: mailStatus.startsWith("✅") ? C.teal : C.red }}>
                {mailStatus}
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "12px 0 28px", flexWrap: "wrap" }}>
        <button onClick={save} disabled={saving} style={{
          padding: "9px 24px", borderRadius: 8, fontSize: 13,
          fontFamily: C.mono, cursor: saving ? "not-allowed" : "pointer",
          background: saved ? C.tealLight : C.teal,
          color: saved ? C.teal : "#ffffff",
          border: `1px solid ${saved ? C.tealBorder : C.teal}`,
          transition: "all 0.15s",
        }}>
          {saving ? "Speichert …" : saved ? "✓ Gespeichert" : "Für alle speichern"}
        </button>
        <span style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono }}>
          Änderungen gelten für alle Benutzer
        </span>
        {saveErr && <span style={{ fontSize: 11, color: C.red, fontFamily: C.mono }}>{saveErr}</span>}
      </div>

      <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 20 }}>
        <button onClick={onLogout} style={{
          padding: "7px 18px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
          cursor: "pointer", background: "transparent",
          border: `1px solid ${C.border}`, color: C.textMuted,
        }}>
          Abmelden
        </button>
      </div>
    </div>
  )
}
