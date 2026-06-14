import { useState, useEffect, useRef } from "react"

const API_BASE_URL = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod"

const C = {
    bg:          "#f8f9fa",
    surface:     "#ffffff",
    border:      "#e5e7eb",
    borderStrong:"#d1d5db",
    text:        "#111827",
    textMuted:   "#6b7280",
    textFaint:   "#9ca3af",
    teal:        "#0d9488",
    tealLight:   "#f0fdfa",
    tealBorder:  "#99f6e4",
    amber:       "#d97706",
    amberLight:  "#fffbeb",
    red:         "#dc2626",
    redLight:    "#fef2f2",
    indigo:      "#4f46e5",
    purple:      "#9333ea",
    green:       "#16a34a",
    mono:        "'DM Mono', monospace",
    sans:        "'DM Sans', sans-serif",
}

const TIME_RANGES = [
    { label: "1h",  hours: 1 },
    { label: "6h",  hours: 6 },
    { label: "24h", hours: 24 },
    { label: "7d",  hours: 168 },
    { label: "Zeitraum", hours: null },
]

const TANK_VARS = (n) => [
    { id: `T${n}_IstT`,  label: "Ist-Temp",  color: C.teal,    bool: false },
    { id: `T${n}_SollT`, label: "Soll-Temp", color: "#94a3b8", bool: false },
    { id: `T${n}_AM`,    label: "Auto",      color: C.indigo,  bool: true },
    { id: `T${n}_Ein`,   label: "Ein",       color: C.amber,   bool: true },
    { id: `T${n}_HV`,    label: "Hand",      color: C.purple,  bool: true },
]

const BK_VARS = [
    { id: "BK_Ist",  label: "Ist-Temp",  color: C.amber,   bool: false },
    { id: "BK_Soll", label: "Soll-Temp", color: "#94a3b8", bool: false },
    { id: "BK_Auto", label: "Auto",      color: C.indigo,  bool: true },
    { id: "BK_Ein",  label: "Ein",       color: C.teal,    bool: true },
]

const PUMPE_VARS = [
    { id: "P1_Val",   label: "Pumpe 1 (%)",      color: C.indigo, bool: false },
    { id: "CWP_Val",  label: "Kühlwasser (%)",    color: C.purple, bool: false },
    { id: "T_Boiler", label: "Boiler (°C)",        color: C.amber,  bool: false },
    { id: "T_HeatEx", label: "Wärmetauscher (°C)", color: C.teal,   bool: false },
]

const SETTINGS_DEFAULTS = {
    tankWarnDelta: 2.0,
    tankCritDelta: 5.0,
    bkWarnDelta:   3.0,
    bkCritDelta:   8.0,
    warnEmail:     "",
    tankLabels: { 1:"", 2:"", 3:"", 4:"", 5:"", 6:"" },
}

//DynamoDB gibt Decimals teils als string zurück - deswegen Number() statt ===1
export function parseBool(val) {
    if (val === null || val === undefined) return false
    return Number(val) === 1
}

export function getTankStatus(istTemp, sollTemp) {
    if (istTemp === null || sollTemp === null) {
        return "unknown"
    }

    const diff = Math.abs(istTemp - sollTemp)

    if (diff > 2) {
        return "alarm"
    }

    if (diff > 0.5) {
        return "warn"
    }

    return "ok"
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
async function loadGlobalSettings(idToken) {
    //erst localStorage prüfen
    const local = loadSettingsFromLocalStorage()
    if (local) {
        console.log("[settings] aus localStorage:", local)
        return local
    }
    //fallback: aus dynamodb lesen (falls auf anderem gerät gespeichert wurde)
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
        console.log("[settings] aus dynamodb:", parsed)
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
        const res = await fetch(url)
        console.log("[settings] dynamodb status:", res.status)
    } catch {
        //cors oder netzwerkfehler - ignorieren, localStorage reicht
    }
    return true  //localStorage hat immer geklappt
}


async function fetchSensor(sensorId, hours, idToken) {
    const url = `${API_BASE_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=${hours}`
    const res = await fetch(url, { headers: { Authorization: idToken } })
    if (!res.ok) throw new Error(`API-Fehler ${res.status} für ${sensorId}`)
    return res.json()
}

//gibt null zurück wenn sensor keine daten hat oder 500 - kein throw
async function fetchLatest(sensorId, idToken) {
    try {
        const res = await fetch(
            `${API_BASE_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=1`,
            { headers: { Authorization: idToken } }
        )
        if (!res.ok) return null
        const data = await res.json()
        if (!data || data.length === 0) return null
        return data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
    } catch {
        return null
    }
}

export function timeAgo(isoString) {
    if (!isoString) return "--"
    const diff = Math.floor((Date.now() - new Date(isoString)) / 1000)
    if (diff < 60)   return `vor ${diff}s`
    if (diff < 3600) return `vor ${Math.floor(diff / 60)}min`
    return `vor ${Math.floor(diff / 3600)}h`
}

//history-chart - bool-overlay im temp-bereich, kompakt möglich
//nur temp-linien, kein bool - bool kommt separat als BoolTrack
export function MultiChart({ seriesData }) {
    const W = 560, padL = 42, padR = 10, padT = 12, padB = 28
    const iw = W - padL - padR

    const tempSeries = seriesData.filter(s => !s.bool && s.points.length >= 2)

    if (tempSeries.length === 0) {
        return (
            <div style={{ padding: "20px 0", textAlign: "center", color: C.textFaint, fontSize: 13, fontFamily: C.mono }}>
                Keine Temperaturdaten für diesen Zeitraum
            </div>
        )
    }

    const allTimes = tempSeries.flatMap(s => s.points.map(p => new Date(p.timestamp).getTime()))
    const tMin = Math.min(...allTimes), tMax = Math.max(...allTimes)
    const tRange = tMax - tMin || 1

    const tempVals = tempSeries.flatMap(s => s.points.map(p => p.value))
    const vMin = Math.min(...tempVals) - 0.5
    const vMax = Math.max(...tempVals) + 0.5
    const vRange = vMax - vMin || 1

    const chartH = 160
    const totalH = chartH + padT + padB

    const toX = iso => padL + ((new Date(iso).getTime() - tMin) / tRange) * iw
    const toY = v   => padT + chartH - ((v - vMin) / vRange) * chartH

    const timeTicks = Array.from({ length: 5 }, (_, i) => {
        const t = new Date(tMin + (i / 4) * tRange)
        const span = tMax - tMin
        if (span < 3600000 * 4) return t.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
        return t.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) + "\n" +
            t.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
    })

    return (
        <svg width="100%" viewBox={`0 0 ${W} ${totalH}`} style={{ overflow: "hidden", display: "block" }}>
            <defs>
                {tempSeries.map(s => (
                    <linearGradient key={s.id} id={`g-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stopColor={s.color} stopOpacity="0.2" />
                        <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                    </linearGradient>
                ))}
                <clipPath id="cc">
                    <rect x={padL} y={padT} width={iw} height={chartH} />
                </clipPath>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map(f => {
                const y = padT + f * chartH
                const v = vMax - f * vRange
                return (
                    <g key={f}>
                        <line x1={padL} y1={y} x2={W - padR} y2={y} stroke={C.border} strokeWidth="0.5" />
                        <text x={padL - 4} y={y + 3.5} textAnchor="end" fontSize="9" fill={C.textFaint} fontFamily={C.mono}>
                            {v.toFixed(1)}
                        </text>
                    </g>
                )
            })}

            <g clipPath="url(#cc)">
                {tempSeries.map(s => {
                    const pts = s.points
                    const area =
                        `M${toX(pts[0].timestamp)},${toY(pts[0].value)} ` +
                        pts.map(p => `L${toX(p.timestamp)},${toY(p.value)}`).join(" ") +
                        ` L${toX(pts[pts.length-1].timestamp)},${padT+chartH} L${toX(pts[0].timestamp)},${padT+chartH} Z`
                    return <path key={s.id+"-a"} d={area} fill={`url(#g-${s.id})`} />
                })}
            </g>

            {tempSeries.map(s => {
                const pts = s.points.map(p => `${toX(p.timestamp)},${toY(p.value)}`).join(" ")
                return (
                    <polyline key={s.id} points={pts} fill="none"
                              stroke={s.color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                              clipPath="url(#cc)" />
                )
            })}

            {timeTicks.map((label, i) => (
                <text key={i} x={padL + (i/4)*iw} y={padT + chartH + 16}
                      textAnchor="middle" fontSize="8" fill={C.textFaint} fontFamily={C.mono}>
                    {label}
                </text>
            ))}
        </svg>
    )
}

//bool-reihen als separate balken-tracks unterhalb des temp-charts
function BoolTracks({ seriesData }) {
    const boolSeries = seriesData.filter(s => s.bool && s.points.length >= 2)
    if (boolSeries.length === 0) return null

    const allTimes = seriesData.flatMap(s => s.points.map(p => new Date(p.timestamp).getTime()))
    const tMin = Math.min(...allTimes), tMax = Math.max(...allTimes)
    const tRange = tMax - tMin || 1
    const toX = iso => ((new Date(iso).getTime() - tMin) / tRange) * 100  //in prozent

    return (
        <div style={{ marginTop: 8 }}>
            {boolSeries.map(s => {
                //aktive segmente berechnen
                const segments = []
                for (let i = 1; i < s.points.length; i++) {
                    if (Number(s.points[i-1].value) === 1) {
                        segments.push({ left: toX(s.points[i-1].timestamp), width: toX(s.points[i].timestamp) - toX(s.points[i-1].timestamp) })
                    }
                }
                //letzter aktiver punkt bis rechten rand
                const last = s.points[s.points.length-1]
                if (s.points.length > 1 && Number(last.value) === 1) {
                    const prev = s.points[s.points.length-2]
                    segments.push({ left: toX(prev.timestamp), width: toX(last.timestamp) - toX(prev.timestamp) })
                }

                return (
                    <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
            <span style={{ fontSize: 10, fontFamily: C.mono, color: s.color, fontWeight: 600, width: 32, flexShrink: 0, textAlign: "right" }}>
              {s.label}
            </span>
                        <div style={{ flex: 1, height: 14, background: "#f1f5f9", borderRadius: 4, position: "relative", overflow: "hidden" }}>
                            {segments.map((seg, k) => (
                                <div key={k} style={{
                                    position: "absolute",
                                    left: `${seg.left}%`,
                                    width: `${Math.max(seg.width, 0.3)}%`,
                                    top: 0, height: "100%",
                                    background: s.color, opacity: 0.7,
                                    borderRadius: 2,
                                }} />
                            ))}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

export function DetailDrawer({ device, idToken, onClose }) {
    const [activeRange, setActiveRange] = useState(0)
    const [customFrom,  setCustomFrom]  = useState("")
    const [customTo,    setCustomTo]    = useState("")
    const [seriesData,  setSeriesData]  = useState([])
    const [loading,     setLoading]     = useState(false)
    const [error,       setError]       = useState("")

    const isCustom = TIME_RANGES[activeRange].hours === null

    async function loadData() {
        setLoading(true)
        setError("")
        try {
            let hours = TIME_RANGES[activeRange].hours
            if (isCustom) {
                if (!customFrom || !customTo) { setLoading(false); return }
                hours = Math.max(1, Math.ceil((new Date(customTo) - new Date(customFrom)) / 3600000))
            }
            const results = await Promise.all(
                device.vars.map(async v => {
                    try {
                        const raw = await fetchSensor(v.id, hours, idToken)
                        const points = isCustom
                            ? raw.filter(p => new Date(p.timestamp) >= new Date(customFrom))
                            : raw
                        points.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
                        return { ...v, points: points.map(p => ({ ...p, value: parseFloat(p.value) })) }
                    } catch {
                        return { ...v, points: [] }
                    }
                })
            )
            setSeriesData(results)
        } catch (err) {
            setError("Fehler: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (!isCustom) loadData()
    }, [activeRange, device?.id ?? device?.short])

    if (!device) return null

    const tempVars = device.vars.filter(v => !v.bool)
    const boolVars = device.vars.filter(v => v.bool)

    return (
        //vollbild-overlay mit rand auf allen seiten
        <div style={{
            position: "fixed", inset: 0, zIndex: 50,
            background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
            padding: 16,  //rand auf allen 4 seiten
            display: "flex", alignItems: "stretch",
        }} onClick={onClose}>
            <div onClick={e => e.stopPropagation()} style={{
                flex: 1,
                background: C.surface,
                borderRadius: 16,
                border: `1px solid ${C.border}`,
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                //kein overflow-y scroll - alles passt rein
            }}>

                {/*header - fixe höhe*/}
                <div style={{
                    padding: "14px 20px 12px",
                    borderBottom: `1px solid ${C.border}`,
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    flexShrink: 0,
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                        <div>
                            <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 1 }}>
                                Verlauf
                            </div>
                            <div style={{ fontSize: 17, fontWeight: 600, color: C.text }}>{device.label}</div>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                            {TIME_RANGES.map((r, i) => (
                                <button key={i} onClick={() => setActiveRange(i)} style={{
                                    padding: "3px 11px", borderRadius: 999, fontSize: 11,
                                    fontFamily: C.mono, cursor: "pointer", border: "1px solid",
                                    borderColor: activeRange === i ? C.teal : C.border,
                                    background:  activeRange === i ? C.tealLight : "transparent",
                                    color:       activeRange === i ? C.teal : C.textMuted,
                                }}>
                                    {r.label}
                                </button>
                            ))}
                        </div>
                        {isCustom && (
                            <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                                <input type="datetime-local" value={customFrom} onChange={e => setCustomFrom(e.target.value)}
                                       style={{ fontSize: 11, fontFamily: C.mono, padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 5, background: C.bg }} />
                                <span style={{ color: C.textFaint, fontSize: 11 }}>–</span>
                                <input type="datetime-local" value={customTo} onChange={e => setCustomTo(e.target.value)}
                                       style={{ fontSize: 11, fontFamily: C.mono, padding: "3px 6px", border: `1px solid ${C.border}`, borderRadius: 5, background: C.bg }} />
                                <button onClick={loadData} style={{
                                    padding: "3px 9px", fontSize: 11, fontFamily: C.mono, cursor: "pointer",
                                    background: C.tealLight, border: `1px solid ${C.tealBorder}`, borderRadius: 5, color: C.teal,
                                }}>Laden</button>
                            </div>
                        )}
                    </div>
                    <button onClick={onClose} style={{
                        background: "transparent", border: `1px solid ${C.border}`,
                        borderRadius: 8, color: C.textMuted, cursor: "pointer",
                        padding: "5px 12px", fontSize: 13, flexShrink: 0,
                    }}>✕</button>
                </div>

                {/*inhalt - flex-grow, kein scroll*/}
                <div style={{ flex: 1, padding: "16px 20px 12px", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>

                    {loading && (
                        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: C.textFaint, fontSize: 13, fontFamily: C.mono }}>
                            Daten werden geladen …
                        </div>
                    )}
                    {error && (
                        <div style={{ fontSize: 12, color: C.red, background: C.redLight, border: "1px solid #fca5a5", borderRadius: 8, padding: "8px 12px", fontFamily: C.mono, marginBottom: 12 }}>
                            {error}
                        </div>
                    )}

                    {!loading && !error && (
                        <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 0 }}>
                            {/*temperatur-legende*/}
                            <div style={{ display: "flex", gap: 12, marginBottom: 6, flexShrink: 0 }}>
                                {tempVars.map(v => (
                                    <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                        <span style={{ width: 14, height: 3, borderRadius: 999, background: v.color, display: "inline-block" }} />
                                        <span style={{ fontSize: 10, color: C.textMuted, fontFamily: C.mono }}>{v.label}</span>
                                    </div>
                                ))}
                            </div>

                            {/*bool-tracks zuerst im DOM aber unten anzeigen - fixe höhe damit sie nicht überlagern*/}
                            {boolVars.length > 0 && (
                                <div style={{ flexShrink: 0, order: 2, marginTop: 8, paddingTop: 8, borderTop: `1px solid ${C.border}` }}>
                                    <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6 }}>
                                        Schaltzustände
                                    </div>
                                    <BoolTracks seriesData={seriesData} />
                                </div>
                            )}

                            {/*temp-chart - order:1 kommt vor bool-tracks im flex, nimmt restliche höhe*/}
                            <div style={{ flex: 1, minHeight: 0, order: 1, overflow: "hidden" }}>
                                <MultiChart seriesData={seriesData} />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

function Pill({ on, label }) {
    return (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: 4,
            padding: "3px 9px", borderRadius: 999, fontSize: 11,
            fontFamily: C.mono, border: "1px solid",
            borderColor: on ? C.tealBorder : C.border,
            background:  on ? C.tealLight  : C.bg,
            color:       on ? C.teal       : C.textFaint,
        }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: on ? C.teal : C.borderStrong, flexShrink: 0 }} />
            {label}
    </span>
    )
}

export function StatusBadge({ status }) {
    const label = {
        alarm: "Alarm",
        warn: "Warnung",
        ok: "OK",
        unknown: "Unbekannt",
    }[status] || status

    return <span>{label}</span>
}
export function TankCard({ tank, onClick }) {
    const status = getTankStatus(tank.istTemp, tank.sollTemp)

    const isOff = !tank.einschalten && !tank.autoModus

    const diff =
        tank.istTemp != null && tank.sollTemp != null
            ? tank.istTemp - tank.sollTemp
            : null

    const alarm = status === "alarm"
    const warn = status === "warn"
    const accent = alarm ? C.red : warn ? C.amber : isOff ? C.textFaint : C.teal

    return (
        <div onClick={() => onClick(tank)} style={{
            background: C.surface,
            border: `1px solid ${alarm ? "#fca5a5" : C.border}`,
            borderRadius: 12, padding: "16px 16px 12px", cursor: "pointer",
            transition: "box-shadow 0.15s, border-color 0.15s",
        }}
             onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)"; e.currentTarget.style.borderColor = alarm ? "#fca5a5" : C.borderStrong }}
             onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = alarm ? "#fca5a5" : C.border }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                    <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 1 }}>{tank.short}</div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: C.textMuted }}>{tank.label}</div>
                    {tank.customLabel ? (
                        <div style={{ fontSize: 11, color: C.teal, fontFamily: C.mono, marginTop: 2, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {tank.customLabel}
                        </div>
                    ) : null}
                </div>
                {alarm && (
                    <span style={{ fontSize: 10, background: C.redLight, color: C.red, border: "1px solid #fca5a5", borderRadius: 999, padding: "2px 8px", fontFamily: C.mono }}>
            Alarm
          </span>
                )}
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 5, marginBottom: 2 }}>
        <span style={{ fontSize: 34, fontWeight: 700, color: accent, fontFamily: C.mono, lineHeight: 1 }}>
          {tank.istTemp !== null ? tank.istTemp.toFixed(1) : "—"}
        </span>
                <span style={{ fontSize: 15, color: C.textFaint }}>°C</span>
            </div>

            <div style={{ fontSize: 12, color: C.textFaint, fontFamily: C.mono, marginBottom: 12 }}>
                Soll {tank.sollTemp !== null ? tank.sollTemp.toFixed(1) : "—"}°C
                {diff !== null && !isOff && (
                    <span style={{ marginLeft: 6, color: accent }}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}°</span>
                )}
            </div>

            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <Pill on={tank.autoModus}   label="Auto" />
                <Pill on={tank.einschalten} label="Ein" />
                <Pill on={tank.handVentil}  label="Hand" />
            </div>
        </div>
    )
}

function BraukesselCard({ bk, onClick }) {
    const diff = (bk.istTemp != null && bk.sollTemp != null) ? bk.istTemp - bk.sollTemp : null
    return (
        <div onClick={() => onClick(bk)} style={{
            background: C.surface, border: `1px solid ${C.border}`,
            borderRadius: 12, padding: "16px 16px 12px", cursor: "pointer",
            transition: "box-shadow 0.15s, border-color 0.15s",
        }}
             onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)"; e.currentTarget.style.borderColor = C.borderStrong }}
             onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = C.border }}
        >
            <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 1 }}>BK</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: C.textMuted, marginBottom: 10 }}>Braukessel</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 5, marginBottom: 2 }}>
        <span style={{ fontSize: 34, fontWeight: 700, color: C.amber, fontFamily: C.mono, lineHeight: 1 }}>
          {bk.istTemp !== null ? bk.istTemp.toFixed(1) : "—"}
        </span>
                <span style={{ fontSize: 15, color: C.textFaint }}>°C</span>
            </div>
            <div style={{ fontSize: 12, color: C.textFaint, fontFamily: C.mono, marginBottom: 12 }}>
                Soll {bk.sollTemp !== null ? bk.sollTemp.toFixed(1) : "—"}°C
                {diff !== null && <span style={{ marginLeft: 6, color: C.amber }}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}°</span>}
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <Pill on={bk.autoModus}   label="Auto" />
                <Pill on={bk.einschalten} label="Ein" />
                <Pill on={bk.ausgHeizung} label="Heizung" />
            </div>
        </div>
    )
}

function PumpeCard({ pumpe, onClick }) {
    return (
        <div onClick={() => onClick(pumpe)} style={{
            background: C.surface, border: `1px solid ${C.border}`,
            borderRadius: 12, padding: "16px 16px 12px", cursor: "pointer",
            transition: "box-shadow 0.15s, border-color 0.15s",
        }}
             onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)"; e.currentTarget.style.borderColor = C.borderStrong }}
             onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = C.border }}
        >
            <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 1 }}>P / CWP</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: C.textMuted, marginBottom: 10 }}>Pumpe & Kühlwasser</div>
            <div style={{ display: "flex", gap: 20, marginBottom: 12 }}>
                <div>
                    <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, marginBottom: 2 }}>Pumpe 1</div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: pumpe.p1Run ? C.indigo : C.textFaint, fontFamily: C.mono, lineHeight: 1 }}>
                        {pumpe.p1Val}<span style={{ fontSize: 12, color: C.textFaint }}>%</span>
                    </div>
                </div>
                <div>
                    <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, marginBottom: 2 }}>Kühlwasser</div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: pumpe.cwpRun ? C.indigo : C.textFaint, fontFamily: C.mono, lineHeight: 1 }}>
                        {pumpe.cwpVal}<span style={{ fontSize: 12, color: C.textFaint }}>%</span>
                    </div>
                </div>
            </div>
            <div style={{ display: "flex", gap: 14, marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono }}>
          Boiler <span style={{ color: C.amber }}>{pumpe.tBoiler}°C</span>
        </span>
                <span style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono }}>
          Wärmetauscher <span style={{ color: C.teal }}>{pumpe.tHeatEx}°C</span>
        </span>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
                <Pill on={pumpe.p1Run}  label="P1" />
                <Pill on={pumpe.cwpRun} label="CWP" />
            </div>
        </div>
    )
}

function SettingsTab({ idToken, settings, onSettingsChange, onLogout }) {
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
        const url = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/send"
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
        <div style={{ maxWidth: 580 }}>
            <div style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 16 }}>
                Einstellungen
            </div>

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

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28, flexWrap: "wrap" }}>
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

export function SystemCard({ title, short, rows }) {
    return (
        <div>
            <div>{short}</div>
            <div>{title}</div>

            {rows.map((row, index) => (
                <div key={index}>
                    <span>{row.label}</span>
                    <span>{row.value}</span>
                </div>
            ))}
        </div>
    )
}
export default function Dashboard({ idToken, onLogout, onSwitch3D }) {
    const [tanks,    setTanks]    = useState(null)
    const [bk,       setBk]       = useState(null)
    const [pumpe,    setPumpe]    = useState(null)
    const [lastSeen, setLastSeen] = useState(null)
    const [selected, setSelected] = useState(null)
    //beim mount: falls von 3D-Ansicht "Einstellungen" geklickt wurde -> localStorage
    const [activeTab, setActiveTab] = useState(() => {
        const nav = localStorage.getItem("brewvis-nav-tab")
        if (nav) { localStorage.removeItem("brewvis-nav-tab"); return nav }
        return "dashboard"
    })
    const [settings,        setSettings]        = useState(SETTINGS_DEFAULTS)
    const [settingsLoaded,  setSettingsLoaded]  = useState(false)

    useEffect(() => {
        loadGlobalSettings(idToken).then(s => {
            if (s) setSettings({ ...SETTINGS_DEFAULTS, ...s, tankLabels: { ...SETTINGS_DEFAULTS.tankLabels, ...(s.tankLabels || {}) } })
            setSettingsLoaded(true)
        })
    }, [idToken])

    async function loadLiveData() {
        try {
            const tankData = []
            for (const n of [1, 2, 3, 4, 5, 6]) {
                const [istT, sollT, am, ein, hv] = await Promise.all([
                    fetchLatest(`T${n}_IstT`,  idToken),
                    fetchLatest(`T${n}_SollT`, idToken),
                    fetchLatest(`T${n}_AM`,    idToken),
                    fetchLatest(`T${n}_Ein`,   idToken),
                    fetchLatest(`T${n}_HV`,    idToken),
                ])
                tankData.push({
                    id: n,
                    label:       `Kühltank ${n}`,
                    short:       `T${n}`,
                    customLabel: settings.tankLabels?.[n] || "",
                    istTemp:     istT  ? parseFloat(istT.value)  : null,
                    sollTemp:    sollT ? parseFloat(sollT.value)  : null,
                    autoModus:   parseBool(am?.value),
                    einschalten: parseBool(ein?.value),
                    handVentil:  parseBool(hv?.value),
                    vars:        TANK_VARS(n),
                })
            }

            //merge statt replace - kein flackern
            setTanks(prev => {
                if (!prev) return tankData
                return tankData.map((t, i) => ({ ...prev[i], ...t }))
            })

            const [bkIst, bkSoll, bkAuto, bkEin, bkH] = await Promise.all([
                fetchLatest("BK_Ist",  idToken),
                fetchLatest("BK_Soll", idToken),
                fetchLatest("BK_Auto", idToken),
                fetchLatest("BK_Ein",  idToken),
                fetchLatest("BK_A_H",  idToken),
            ])
            setBk(prev => ({
                ...(prev || {}),
                label:       "Braukessel",
                short:       "BK",
                istTemp:     bkIst  ? parseFloat(bkIst.value)  : null,
                sollTemp:    bkSoll ? parseFloat(bkSoll.value)  : null,
                autoModus:   parseBool(bkAuto?.value),
                einschalten: parseBool(bkEin?.value),
                ausgHeizung: parseBool(bkH?.value),
                vars:        BK_VARS,
            }))

            const [p1Run, p1Val, cwpRun, cwpVal, tBoiler, tHeatEx] = await Promise.all([
                fetchLatest("P1_Run",   idToken),
                fetchLatest("P1_Val",   idToken),
                fetchLatest("CWP_Run",  idToken),
                fetchLatest("CWP_Val",  idToken),
                fetchLatest("T_Boiler", idToken),
                fetchLatest("T_HeatEx", idToken),
            ])
            setPumpe(prev => ({
                ...(prev || {}),
                label:   "Pumpe & Kühlwasser",
                short:   "P",
                p1Run:   parseBool(p1Run?.value),
                p1Val:   p1Val   ? parseFloat(p1Val.value).toFixed(0)   : "—",
                cwpRun:  parseBool(cwpRun?.value),
                cwpVal:  cwpVal  ? parseFloat(cwpVal.value).toFixed(0)  : "—",
                tBoiler: tBoiler ? parseFloat(tBoiler.value).toFixed(1) : "—",
                tHeatEx: tHeatEx ? parseFloat(tHeatEx.value).toFixed(1) : "—",
                vars:    PUMPE_VARS,
            }))

            if (bkIst) setLastSeen(bkIst.timestamp)
        } catch (err) {
            console.error("loadLiveData fehler:", err)
        }
    }

    useEffect(() => {
        if (!settingsLoaded) return
        loadLiveData()
        const iv = setInterval(loadLiveData, 15000)
        return () => clearInterval(iv)
    }, [settingsLoaded])

    const alarmCount = tanks
        ? tanks.filter(t => t.einschalten && t.istTemp !== null && t.sollTemp !== null
            && Math.abs(t.istTemp - t.sollTemp) > (settings.tankWarnDelta || 2)).length
        : 0

    const isLive = lastSeen && (Date.now() - new Date(lastSeen)) < 30000

    const navBtn = (active) => ({
        padding: "5px 14px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
        border: "1px solid",
        borderColor: active ? C.teal : C.border,
        background:  active ? C.tealLight : "transparent",
        color:       active ? C.teal : C.textMuted,
        cursor: "pointer", transition: "all 0.12s",
    })

    return (
        //kein maxWidth, kein margin auto - sonst seitliche ränder
        <div style={{ minHeight: "100vh", background: C.bg, fontFamily: C.sans, color: C.text }}>
            <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
            <style>{`html,body{margin:0;padding:0;background:${C.bg};}*{box-sizing:border-box;}::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:${C.border};border-radius:3px}`}</style>

            <div style={{
                position: "sticky", top: 0, zIndex: 40,
                background: "rgba(248,249,250,0.95)", backdropFilter: "blur(10px)",
                borderBottom: `1px solid ${C.border}`,
                padding: "0 24px", height: 50,
                display: "flex", alignItems: "center", justifyContent: "space-between",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Brew<span style={{ color: C.teal }}>Vis</span>
          </span>
                    <div style={{ width: 1, height: 16, background: C.border }} />
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
                width: 7, height: 7, borderRadius: "50%", display: "inline-block",
                background: isLive ? C.teal : C.red,
                boxShadow: isLive ? "0 0 0 2px rgba(13,148,136,0.2)" : "none",
            }} />
                        <span style={{ fontSize: 12, fontFamily: C.mono, color: isLive ? C.teal : C.red }}>
              {isLive ? "Live" : "Verbindung unterbrochen"}
            </span>
                        {lastSeen && (
                            <span style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint }}>
                · {timeAgo(lastSeen)}
              </span>
                        )}
                    </div>
                    {alarmCount > 0 && (
                        <span style={{
                            fontSize: 11, fontFamily: C.mono, padding: "2px 9px", borderRadius: 999,
                            background: C.redLight, color: C.red, border: "1px solid #fca5a5",
                        }}>
              {alarmCount} Alarm{alarmCount > 1 ? "e" : ""}
            </span>
                    )}
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                    <button style={navBtn(activeTab === "dashboard")} onClick={() => setActiveTab("dashboard")}>Dashboard</button>
                    <button onClick={onSwitch3D} style={navBtn(false)}>3D-Ansicht</button>
                    <button style={navBtn(activeTab === "einstellungen")} onClick={() => setActiveTab("einstellungen")}>Einstellungen</button>
                </div>
            </div>

            <div style={{ padding: "24px" }}>
                {activeTab === "dashboard" && (
                    <>
                        <div style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
                            Kühltanks · Klicken für Verlauf
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(185px, 1fr))", gap: 10, marginBottom: 24 }}>
                            {tanks
                                ? tanks.map(t => <TankCard key={t.id} tank={t} onClick={setSelected} />)
                                : [1,2,3,4,5,6].map(n => (
                                    <div key={n} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, height: 155, opacity: 0.4 }} />
                                ))
                            }
                        </div>

                        <div style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
                            Systeme
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(255px, 1fr))", gap: 10 }}>
                            {bk    && <BraukesselCard bk={bk}      onClick={setSelected} />}
                            {pumpe && <PumpeCard      pumpe={pumpe} onClick={setSelected} />}
                        </div>
                    </>
                )}

                {activeTab === "einstellungen" && (
                    <SettingsTab
                        idToken={idToken}
                        settings={settings}
                        onSettingsChange={setSettings}
                        onLogout={onLogout}
                    />
                )}
            </div>

            {selected && (
                <DetailDrawer device={selected} idToken={idToken} onClose={() => setSelected(null)} />
            )}
        </div>
    )
}
