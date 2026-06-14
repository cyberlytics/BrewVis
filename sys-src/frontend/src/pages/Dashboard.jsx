import { useState, useEffect } from "react"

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
    amber:     "#d97706",
    red:       "#dc2626",
    redLight:  "#fef2f2",
    indigo:    "#4f46e5",
    mono:      "'DM Mono', monospace",
    sans:      "'DM Sans', sans-serif",
}

async function fetchLatest(sensorId, idToken) {
    const url = `${API_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=1`
    const res = await fetch(url, { headers: { Authorization: idToken } })
    if (!res.ok) return null
    const data = await res.json()
    if (!data || data.length === 0) return null
    return data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
}

//verlaufsdaten holen, mehr stunden als fetchLatest
async function fetchHistory(sensorId, idToken, hours = 6) {
    const url = `${API_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=${hours}`
    const res = await fetch(url, { headers: { Authorization: idToken } })
    if (!res.ok) return []
    const data = await res.json()
    if (!data || data.length === 0) return []
    return data.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
}

function timeAgo(iso) {
    const diff = Math.floor((Date.now() - new Date(iso)) / 1000)
    if (diff < 60) return `vor ${diff}s`
    if (diff < 3600) return `vor ${Math.floor(diff / 60)}min`
    return `vor ${Math.floor(diff / 3600)}h`
}

function parseBool(val) {
    if (val === 1 || val === true) return true
    if (val === "1" || val === "true") return true
    return false
}

function getTankStatus(istTemp, sollTemp) {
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

function StatusBadge({ label, active }) {
    return (
        <span style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 8px",
            borderRadius: 999,
            fontSize: 11,
            fontFamily: C.mono,
            border: "1px solid",
            borderColor: active ? C.tealBorder : C.border,
            background:  active ? C.tealLight  : C.bg,
            color:       active ? C.teal       : C.textFaint,
        }}>
      <span style={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          background: active ? C.teal : "#d1d5db",
          flexShrink: 0,
      }} />
            {label}
    </span>
    )
}

//simples SVG-Liniendiagramm, kein recharts o.ä. weil das zu viel overhead wäre
//Idee von hier: https://stackoverflow.com/questions/44278985/svg-polyline-from-array-of-points
function MiniChart({ points, color = C.teal, width = 280, height = 60 }) {
    if (!points || points.length < 2) {
        return (
            <div style={{
                width,
                height,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontFamily: C.mono,
                color: C.textFaint,
            }}>
                nicht genug Daten
            </div>
        )
    }

    const vals = points.map(p => p.value)
    const minVal = Math.min(...vals)
    const maxVal = Math.max(...vals)
    const range = maxVal - minVal || 1

    //padding damit linie nicht am rand klebt
    const padX = 4
    const padY = 6

    const toX = (i) => padX + (i / (points.length - 1)) * (width - padX * 2)
    const toY = (v) => padY + (1 - (v - minVal) / range) * (height - padY * 2)

    const polyPoints = points.map((p, i) => `${toX(i)},${toY(p.value)}`).join(" ")

    //füllbereich unter der kurve
    const fillPoints =
        `${toX(0)},${height} ` +
        polyPoints +
        ` ${toX(points.length - 1)},${height}`

    return (
        <svg width={width} height={height} style={{ display: "block" }}>
            <defs>
                <linearGradient id={`grad-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor={color} stopOpacity="0.15" />
                    <stop offset="100%" stopColor={color} stopOpacity="0.01" />
                </linearGradient>
            </defs>
            <polygon
                points={fillPoints}
                fill={`url(#grad-${color.replace("#", "")})`}
            />
            <polyline
                points={polyPoints}
                fill="none"
                stroke={color}
                strokeWidth="1.5"
                strokeLinejoin="round"
                strokeLinecap="round"
            />
        </svg>
    )
}

//DetailDrawer - erster entwurf, noch nicht perfekt
function DetailDrawer({ tank, idToken, onClose }) {
    const [histIst,  setHistIst]  = useState([])
    const [histSoll, setHistSoll] = useState([])
    const [loadingHist, setLoadingHist] = useState(false)

    useEffect(() => {
        if (!tank) return
        setLoadingHist(true)

        //beide verlaufe parallel holen
        Promise.all([
            fetchHistory(`T${tank.id}_IstT`,  idToken, 6),
            fetchHistory(`T${tank.id}_SollT`, idToken, 6),
        ]).then(([ist, soll]) => {
            setHistIst(ist.map(p => ({ value: parseFloat(p.value), ts: p.timestamp })))
            setHistSoll(soll.map(p => ({ value: parseFloat(p.value), ts: p.timestamp })))
        }).catch(err => {
            console.error("verlauf laden fehler:", err)
        }).finally(() => {
            setLoadingHist(false)
        })
    }, [tank?.id])

    if (!tank) return null

    const diff  = tank.istTemp !== null && tank.sollTemp !== null
        ? tank.istTemp - tank.sollTemp
        : null
    const alarm = diff !== null && Math.abs(diff) > 2
    const color = alarm ? C.red : C.teal

    return (
        <>
            {/* backdrop */}
            <div
                onClick={onClose}
                style={{
                    position: "fixed", inset: 0,
                    background: "rgba(0,0,0,0.2)",
                    zIndex: 50,
                }}
            />

            <div style={{
                position: "fixed",
                right: 0, top: 0, bottom: 0,
                width: 360,
                background: C.surface,
                borderLeft: `1px solid ${C.border}`,
                zIndex: 51,
                display: "flex",
                flexDirection: "column",
                boxShadow: "-4px 0 20px rgba(0,0,0,0.08)",
            }}>
                <div style={{
                    padding: "16px 20px",
                    borderBottom: `1px solid ${C.border}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                }}>
                    <div>
                        <div style={{ fontSize: 10, color: C.textFaint, fontFamily: C.mono, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                            T{tank.id}
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 600 }}>Kühltank {tank.id}</div>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            border: "none", background: "transparent",
                            cursor: "pointer", fontSize: 18, color: C.textFaint,
                            lineHeight: 1, padding: 4,
                        }}
                    >
                        ✕
                    </button>
                </div>

                <div style={{ padding: "20px", overflowY: "auto", flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginBottom: 4 }}>
            <span style={{ fontSize: 40, fontWeight: 700, color, fontFamily: C.mono, lineHeight: 1 }}>
              {tank.istTemp !== null ? tank.istTemp.toFixed(1) : "—"}
            </span>
                        <span style={{ fontSize: 16, color: C.textFaint }}>°C</span>
                    </div>

                    <div style={{ fontSize: 12, color: C.textFaint, fontFamily: C.mono, marginBottom: 20 }}>
                        Soll {tank.sollTemp !== null ? tank.sollTemp.toFixed(1) : "—"}°C
                        {diff !== null && (
                            <span style={{ marginLeft: 6, color }}>
                {diff > 0 ? "+" : ""}{diff.toFixed(1)}°
              </span>
                        )}
                    </div>

                    <div style={{ display: "flex", gap: 4, marginBottom: 24 }}>
                        <StatusBadge label="Auto" active={tank.autoModus} />
                        <StatusBadge label="Ein"  active={tank.einschalten} />
                        <StatusBadge label="Hand" active={tank.handVentil} />
                    </div>

                    {/* temperaturverlauf */}
                    <div style={{
                        fontSize: 11,
                        fontFamily: C.mono,
                        color: C.textFaint,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        marginBottom: 10,
                    }}>
                        Verlauf (6h)
                    </div>

                    <div style={{
                        background: C.bg,
                        borderRadius: 8,
                        padding: "12px",
                        border: `1px solid ${C.border}`,
                    }}>
                        {loadingHist ? (
                            <div style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint, textAlign: "center", padding: "20px 0" }}>
                                lade Verlauf...
                            </div>
                        ) : (
                            <>
                                {/* sollwert-linie drüber legen wäre schöner, kommt später */}
                                <MiniChart points={histIst} color={color} width={296} height={80} />

                                {/*Alte variante war width 260 aber das hat nich gestimmt mit padding*/}
                                {/* <MiniChart points={histIst} color={color} width={260} height={80} /> */}

                                <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                        <div style={{ width: 12, height: 2, background: color, borderRadius: 1 }} />
                                        <span style={{ fontSize: 10, fontFamily: C.mono, color: C.textFaint }}>Ist</span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/*TODO: hier noch soll-verlauf einzeichnen wenn ich weiß wie man zwei SVG-kurven überlagert*/}
                </div>
            </div>
        </>
    )
}

function TankCard({ tank, onClick }) {
    const diff  = tank.istTemp !== null && tank.sollTemp !== null
        ? tank.istTemp - tank.sollTemp
        : null
    const status = getTankStatus(tank.istTemp, tank.sollTemp)

    const alarm = status === "alarm"
    const warn  = status === "warn"
    const color = alarm ? C.red : warn ? C.amber : C.teal

    return (
        <div
            onClick={onClick}
            style={{
                background: C.surface,
                border: `1px solid ${alarm ? "#fca5a5" : C.border}`,
                borderRadius: 12,
                padding: "16px 16px 12px",
                cursor: "pointer",
                transition: "box-shadow 0.15s ease",
            }}
            onMouseEnter={e => e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.08)"}
            onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
        >
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <div>
                    <div style={{
                        fontSize: 10,
                        color: C.textFaint,
                        fontFamily: C.mono,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                    }}>
                        T{tank.id}
                    </div>
                    <div style={{ fontSize: 13, color: C.textMuted, fontWeight: 500 }}>
                        Kühltank {tank.id}
                    </div>
                </div>

                {alarm && (
                    <span style={{
                        fontSize: 10,
                        background: C.redLight,
                        color: C.red,
                        border: "1px solid #fca5a5",
                        borderRadius: 999,
                        padding: "2px 8px",
                        fontFamily: C.mono,
                        alignSelf: "flex-start",
                    }}>
            Alarm
          </span>
                )}
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginBottom: 2 }}>
        <span style={{
            fontSize: 32,
            fontWeight: 700,
            color,
            fontFamily: C.mono,
            lineHeight: 1,
        }}>
          {tank.istTemp !== null ? tank.istTemp.toFixed(1) : "—"}
        </span>
                <span style={{ fontSize: 14, color: C.textFaint }}>°C</span>
            </div>

            <div style={{ fontSize: 11, color: C.textFaint, fontFamily: C.mono, marginBottom: 12 }}>
                Soll {tank.sollTemp !== null ? tank.sollTemp.toFixed(1) : "—"}°C
                {diff !== null && (
                    <span style={{ marginLeft: 6, color }}>
            {diff > 0 ? "+" : ""}{diff.toFixed(1)}°
          </span>
                )}
            </div>

            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <StatusBadge label="Auto" active={tank.autoModus} />
                <StatusBadge label="Ein"  active={tank.einschalten} />
                <StatusBadge label="Hand" active={tank.handVentil} />
            </div>
        </div>
    )
}

function SystemCard({ title, short, rows }) {
    return (
        <div style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 12,
            padding: "16px 16px 12px",
        }}>
            <div style={{
                fontSize: 10,
                color: C.textFaint,
                fontFamily: C.mono,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: 1,
            }}>
                {short}
            </div>
            <div style={{ fontSize: 13, fontWeight: 500, color: C.textMuted, marginBottom: 14 }}>
                {title}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {rows.map(r => (
                    <div key={r.label} style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                    }}>
                        <span style={{ fontSize: 12, color: C.textFaint, fontFamily: C.mono }}>{r.label}</span>
                        <span style={{
                            fontSize: 14,
                            fontWeight: 600,
                            color: r.color || C.text,
                            fontFamily: C.mono,
                        }}>
              {r.value ?? "—"}
            </span>
                    </div>
                ))}
            </div>
        </div>
    )
}

export { parseBool, timeAgo, getTankStatus, StatusBadge, TankCard, SystemCard }
export default function Dashboard({ idToken, onLogout, onSwitch3D }) {
    const [tanks,    setTanks]    = useState(null)
    const [bk,       setBk]       = useState(null)
    const [pumpe,    setPumpe]    = useState(null)
    const [lastSeen, setLastSeen] = useState(null)
    const [loading,  setLoading]  = useState(false)
    const [selected, setSelected] = useState(null)

    async function loadLiveData() {
        if (loading) return
        setLoading(true)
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
                    id:          n,
                    istTemp:     istT  ? parseFloat(istT.value)  : null,
                    sollTemp:    sollT ? parseFloat(sollT.value) : null,
                    autoModus:   am    ? parseBool(am.value)     : false,
                    einschalten: ein   ? parseBool(ein.value)    : false,
                    handVentil:  hv    ? parseBool(hv.value)     : false,
                })
            }
            setTanks(tankData)

            const [bkIst, bkSoll] = await Promise.all([
                fetchLatest("BK_Ist",  idToken),
                fetchLatest("BK_Soll", idToken),
            ])
            setBk({
                ist:  bkIst  ? parseFloat(bkIst.value).toFixed(1)  : null,
                soll: bkSoll ? parseFloat(bkSoll.value).toFixed(1) : null,
            })

            const [p1Val, cwpVal, tBoiler, tHeatEx] = await Promise.all([
                fetchLatest("P1_Val",   idToken),
                fetchLatest("CWP_Val",  idToken),
                fetchLatest("T_Boiler", idToken),
                fetchLatest("T_HeatEx", idToken),
            ])
            setPumpe({
                p1Val:   p1Val   ? parseFloat(p1Val.value).toFixed(0)   : null,
                cwpVal:  cwpVal  ? parseFloat(cwpVal.value).toFixed(0)  : null,
                tBoiler: tBoiler ? parseFloat(tBoiler.value).toFixed(1) : null,
                tHeatEx: tHeatEx ? parseFloat(tHeatEx.value).toFixed(1) : null,
            })

            if (bkIst) setLastSeen(bkIst.timestamp)

            //selektierten tank aktualisieren wenn drawer offen ist
            if (selected !== null && tankData.length > 0) {
                const updated = tankData.find(t => t.id === selected.id)
                if (updated) setSelected(updated)
            }
        } catch(err) {
            console.error("loadLiveData fehler:", err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadLiveData()
        const iv = setInterval(loadLiveData, 20000)
        return () => clearInterval(iv)
    }, [])

    const alarmCount = tanks
        ? tanks.filter(t =>
            t.istTemp !== null && t.sollTemp !== null &&
            Math.abs(t.istTemp - t.sollTemp) > 2
        ).length
        : 0

    const isLive = lastSeen && (Date.now() - new Date(lastSeen)) < 60000

    return (
        <div style={{ minHeight: "100vh", background: C.bg, fontFamily: C.sans, color: C.text }}>
            <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />

            <div style={{
                position: "sticky",
                top: 0,
                zIndex: 40,
                background: "rgba(248,249,250,0.92)",
                backdropFilter: "blur(10px)",
                borderBottom: `1px solid ${C.border}`,
                padding: "0 20px",
                height: 50,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Brew<span style={{ color: C.teal }}>Vis</span>
          </span>

                    <div style={{ width: 1, height: 16, background: C.border }} />

                    {/* live-indikator */}
                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: isLive ? C.teal : C.red,
                boxShadow: isLive ? "0 0 0 2px rgba(13,148,136,0.2)" : "none",
            }} />
                        <span style={{ fontSize: 12, fontFamily: C.mono, color: isLive ? C.teal : C.red }}>
              {isLive ? "Live" : "offline"}
            </span>
                        {lastSeen && (
                            <span style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint }}>
                · {timeAgo(lastSeen)}
              </span>
                        )}
                    </div>

                    {alarmCount > 0 && (
                        <span style={{
                            fontSize: 11,
                            fontFamily: C.mono,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: C.redLight,
                            color: C.red,
                            border: "1px solid #fca5a5",
                        }}>
              {alarmCount} Alarm{alarmCount > 1 ? "e" : ""}
            </span>
                    )}
                </div>

                {/* menübuttons rechts */}
                <div style={{ display: "flex", gap: 6 }}>
                    {onSwitch3D && (
                        <button
                            onClick={onSwitch3D}
                            style={{
                                padding: "4px 12px",
                                borderRadius: 8,
                                fontSize: 12,
                                fontFamily: C.mono,
                                background: "transparent",
                                border: `1px solid ${C.border}`,
                                color: C.textMuted,
                                cursor: "pointer",
                            }}
                        >
                            3D-Ansicht
                        </button>
                    )}
                    <button
                        onClick={onLogout}
                        style={{
                            padding: "4px 12px",
                            borderRadius: 8,
                            fontSize: 12,
                            fontFamily: C.mono,
                            background: "transparent",
                            border: `1px solid ${C.border}`,
                            color: C.textMuted,
                            cursor: "pointer",
                        }}
                    >
                        Abmelden
                    </button>
                </div>
            </div>

            <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px" }}>

                <div style={{
                    fontSize: 11,
                    fontFamily: C.mono,
                    color: C.textFaint,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    marginBottom: 10,
                }}>
                    Kühltanks
                </div>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                    gap: 8,
                    marginBottom: 24,
                }}>
                    {tanks
                        ? tanks.map(t => (
                            <TankCard
                                key={t.id}
                                tank={t}
                                onClick={() => setSelected(t)}
                            />
                        ))
                        : [1,2,3,4,5,6].map(n => (
                            <div key={n} style={{
                                background: C.surface,
                                border: `1px solid ${C.border}`,
                                borderRadius: 12,
                                height: 150,
                                opacity: 0.4,
                            }} />
                        ))
                    }
                </div>

                <div style={{
                    fontSize: 11,
                    fontFamily: C.mono,
                    color: C.textFaint,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    marginBottom: 10,
                }}>
                    Systeme
                </div>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                    gap: 8,
                }}>
                    {bk && (
                        <SystemCard
                            title="Braukessel"
                            short="BK"
                            rows={[
                                { label: "Ist-Temp",  value: bk.ist  ? `${bk.ist} °C`  : "—", color: C.amber },
                                { label: "Soll-Temp", value: bk.soll ? `${bk.soll} °C` : "—", color: C.textMuted },
                            ]}
                        />
                    )}
                    {pumpe && (
                        <SystemCard
                            title="Pumpe & Kühlwasser"
                            short="P / CWP"
                            rows={[
                                { label: "Pumpe 1",       value: pumpe.p1Val   ? `${pumpe.p1Val} %`    : "—", color: C.indigo },
                                { label: "Kühlwasser",    value: pumpe.cwpVal  ? `${pumpe.cwpVal} %`   : "—", color: C.indigo },
                                { label: "Boiler",        value: pumpe.tBoiler ? `${pumpe.tBoiler} °C` : "—", color: C.amber },
                                { label: "Wärmetauscher", value: pumpe.tHeatEx ? `${pumpe.tHeatEx} °C` : "—", color: C.teal },
                            ]}
                        />
                    )}
                </div>
            </div>

            {/* detail-drawer - tank auswählen */}
            <DetailDrawer
                tank={selected}
                idToken={idToken}
                onClose={() => setSelected(null)}
            />

            <style>{`
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 3px }
      `}</style>
        </div>
    )
}
