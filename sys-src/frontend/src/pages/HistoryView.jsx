import { useState, useEffect, useRef } from "react"
import { API_BASE_URL } from "./config"
import { C } from "./theme"

const TIME_RANGES = [
    { label: "1h",  hours: 1 },
    { label: "6h",  hours: 6 },
    { label: "24h", hours: 24 },
    { label: "7d",  hours: 168 },
    { label: "Zeitraum", hours: null },
]

async function fetchSensor(sensorId, hours, idToken) {
    const url = `${API_BASE_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=${hours}`
    const res = await fetch(url, { headers: { Authorization: idToken } })
    if (!res.ok) throw new Error(`API-Fehler ${res.status} für ${sensorId}`)
    return res.json()
}

//sucht im sortierten punkte-array den zeitlich nächsten punkt zu t (ms)
function nearestPoint(points, t) {
    if (!points || points.length === 0) return null
    const last = points.length - 1
    if (t <= new Date(points[0].timestamp).getTime()) return points[0]
    if (t >= new Date(points[last].timestamp).getTime()) return points[last]
    let lo = 0, hi = last
    while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (new Date(points[mid].timestamp).getTime() < t) lo = mid + 1
        else hi = mid
    }
    const a = points[lo - 1], b = points[lo]
    if (!a) return b
    if (!b) return a
    const ta = new Date(a.timestamp).getTime(), tb = new Date(b.timestamp).getTime()
    return (t - ta) <= (tb - t) ? a : b
}

const PAD_L = 42, PAD_R = 14, PAD_T = 10
const LANE_H = 15, LANE_GAP = 5, LANE_TOP_GAP = 10
const TICK_H = 20

//ein svg für temp-linien UND bool-spuren zusammen, gleiche toX skala für beides
//dadurch ist "Auto"/"Ein"/"Hand" immer exakt unter der passenden temp-stelle
function HistoryChart({ seriesData }) {
    const wrapRef = useRef(null)
    const svgRef  = useRef(null)
    const [size,  setSize]  = useState({ w: 0, h: 0 })
    const [hover, setHover] = useState(null)

    //misst die echte größe des chart-bereichs - viewBox wird exakt darauf gesetzt
    //(1 svg-einheit = 1 echtes pixel), dadurch keine verzerrung, egal wie groß/klein
    useEffect(() => {
        if (!wrapRef.current) return
        const obs = new ResizeObserver(entries => {
            const { width, height } = entries[0].contentRect
            setSize({ w: Math.round(width), h: Math.round(height) })
        })
        obs.observe(wrapRef.current)
        return () => obs.disconnect()
    }, [])

    const tempSeries = seriesData.filter(s => !s.bool && s.points.length >= 2)
    const boolSeries = seriesData.filter(s => s.bool && s.points.length >= 2)
    const allPoints  = seriesData.flatMap(s => s.points)
    const hasData = allPoints.length > 0 && tempSeries.length > 0
    const ready   = hasData && size.w > 20 && size.h > 20

    let chart = null
    if (ready) {
        const allTimes = allPoints.map(p => new Date(p.timestamp).getTime())
        const tMin = Math.min(...allTimes), tMax = Math.max(...allTimes)
        const tRange = tMax - tMin || 1

        const tempVals = tempSeries.flatMap(s => s.points.map(p => p.value))
        const vMin = Math.min(...tempVals) - 0.5
        const vMax = Math.max(...tempVals) + 0.5
        const vRange = vMax - vMin || 1

        const W = size.w, totalH = size.h
        const iw = W - PAD_L - PAD_R
        const lanesH = boolSeries.length * (LANE_H + LANE_GAP)
        const reservedBottom = TICK_H + lanesH + (boolSeries.length ? LANE_TOP_GAP : 0)
        const CHART_H = Math.max(40, totalH - PAD_T - reservedBottom)
        const laneAreaTop = PAD_T + CHART_H + (boolSeries.length ? LANE_TOP_GAP : 0)

        const toX = iso => PAD_L + ((new Date(iso).getTime() - tMin) / tRange) * iw
        const toY = v   => PAD_T + CHART_H - ((v - vMin) / vRange) * CHART_H

        const timeTicks = Array.from({ length: 5 }, (_, i) => {
            const t = new Date(tMin + (i / 4) * tRange)
            const span = tMax - tMin
            return span < 3600000 * 4
                ? t.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
                : t.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) + " " + t.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
        })

        function handleMove(e) {
            const rect = svgRef.current.getBoundingClientRect()
            const relX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
            const svgX = relX * W
            if (svgX < PAD_L || svgX > W - PAD_R) { setHover(null); return }
            const t = tMin + ((svgX - PAD_L) / iw) * tRange
            setHover({ x: svgX, t, frac: relX })
        }

        chart = { W, totalH, iw, CHART_H, laneAreaTop, lanesH, vMax, vRange, toX, toY, timeTicks, handleMove }
    }

    const hoverTemp = (hover && chart) ? tempSeries.map(s => ({ ...s, p: nearestPoint(s.points, hover.t) })) : null
    const hoverBool = (hover && chart) ? boolSeries.map(s => ({ ...s, p: nearestPoint(s.points, hover.t) })) : null

    return (
        <div ref={wrapRef} style={{ position: "relative", width: "100%", height: "100%" }}>
            {!hasData && (
                <div style={{ padding: "20px 0", textAlign: "center", color: C.textFaint, fontSize: 13, fontFamily: C.mono }}>
                    Keine Daten für diesen Zeitraum
                </div>
            )}

            {chart && (
                <svg
                    ref={svgRef}
                    viewBox={`0 0 ${chart.W} ${chart.totalH}`}
                    style={{ width: "100%", height: "100%", display: "block", cursor: "crosshair" }}
                    onMouseMove={chart.handleMove}
                    onMouseLeave={() => setHover(null)}
                >
                    <defs>
                        {tempSeries.map(s => (
                            <linearGradient key={s.id} id={`g-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%"   stopColor={s.color} stopOpacity="0.2" />
                                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                            </linearGradient>
                        ))}
                        <clipPath id="cc"><rect x={PAD_L} y={PAD_T} width={chart.iw} height={chart.CHART_H} /></clipPath>
                    </defs>

                    {[0, 0.25, 0.5, 0.75, 1].map(f => {
                        const y = PAD_T + f * chart.CHART_H
                        const v = chart.vMax - f * chart.vRange
                        return (
                            <g key={f}>
                                <line x1={PAD_L} y1={y} x2={chart.W - PAD_R} y2={y} stroke={C.border} strokeWidth="0.5" />
                                <text x={PAD_L - 4} y={y + 3.5} textAnchor="end" fontSize="9" fill={C.textFaint} fontFamily={C.mono}>{v.toFixed(1)}</text>
                            </g>
                        )
                    })}

                    <g clipPath="url(#cc)">
                        {tempSeries.map(s => {
                            const pts = s.points
                            const area = `M${chart.toX(pts[0].timestamp)},${chart.toY(pts[0].value)} ` +
                                pts.map(p => `L${chart.toX(p.timestamp)},${chart.toY(p.value)}`).join(" ") +
                                ` L${chart.toX(pts[pts.length-1].timestamp)},${PAD_T+chart.CHART_H} L${chart.toX(pts[0].timestamp)},${PAD_T+chart.CHART_H} Z`
                            return <path key={s.id+"-a"} d={area} fill={`url(#g-${s.id})`} />
                        })}
                        {tempSeries.map(s => (
                            <polyline key={s.id} points={s.points.map(p => `${chart.toX(p.timestamp)},${chart.toY(p.value)}`).join(" ")}
                                      fill="none" stroke={s.color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        ))}
                    </g>

                    {/*bool-spuren - selbe toX wie der temp-chart oben, daher zeitlich exakt deckungsgleich*/}
                    {boolSeries.map((s, laneIdx) => {
                        const laneY = chart.laneAreaTop + laneIdx * (LANE_H + LANE_GAP)
                        const segments = []
                        for (let i = 1; i < s.points.length; i++) {
                            if (Number(s.points[i-1].value) === 1) {
                                segments.push([chart.toX(s.points[i-1].timestamp), chart.toX(s.points[i].timestamp)])
                            }
                        }
                        const lastP = s.points[s.points.length-1]
                        if (Number(lastP.value) === 1) {
                            const prevP = s.points[s.points.length-2]
                            segments.push([chart.toX(prevP.timestamp), chart.toX(lastP.timestamp)])
                        }
                        return (
                            <g key={s.id}>
                                <text x={PAD_L - 4} y={laneY + LANE_H/2 + 3} textAnchor="end" fontSize="9" fontFamily={C.mono} fill={s.color} fontWeight="600">{s.label}</text>
                                <rect x={PAD_L} y={laneY} width={chart.iw} height={LANE_H} rx="3" fill="#f1f5f9" />
                                {segments.map(([x1, x2], k) => (
                                    <rect key={k} x={x1} y={laneY} width={Math.max(x2 - x1, 1.5)} height={LANE_H} rx="3" fill={s.color} opacity="0.7" />
                                ))}
                            </g>
                        )
                    })}

                    {/*vertikale gitterlinien über chart + spuren - macht die zuordnung am bildschirm leichter*/}
                    {[0, 1, 2, 3, 4].map(i => (
                        <line key={i} x1={PAD_L+(i/4)*chart.iw} y1={PAD_T} x2={PAD_L+(i/4)*chart.iw} y2={chart.laneAreaTop+chart.lanesH}
                              stroke={C.border} strokeWidth="0.5" strokeDasharray="2,2" />
                    ))}

                    {chart.timeTicks.map((label, i) => (
                        <text key={i} x={PAD_L + (i/4)*chart.iw} y={chart.laneAreaTop + chart.lanesH + 14}
                              textAnchor="middle" fontSize="8" fill={C.textFaint} fontFamily={C.mono}>{label}</text>
                    ))}

                    {hover && (
                        <line x1={hover.x} y1={PAD_T} x2={hover.x} y2={chart.laneAreaTop+chart.lanesH}
                              stroke={C.textMuted} strokeWidth="1" strokeDasharray="3,3" />
                    )}
                </svg>
            )}

            {hover && chart && (
                <div style={{
                    position: "absolute", top: 4,
                    left:  hover.frac > 0.6 ? "auto" : `calc(${(hover.x / chart.W) * 100}% + 8px)`,
                    right: hover.frac > 0.6 ? `calc(${100 - (hover.x / chart.W) * 100}% + 8px)` : "auto",
                    background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8,
                    padding: "6px 10px", fontSize: 11, fontFamily: C.mono, color: C.text,
                    boxShadow: "0 4px 12px rgba(0,0,0,0.12)", pointerEvents: "none", whiteSpace: "nowrap", zIndex: 5,
                }}>
                    <div style={{ color: C.textFaint, marginBottom: 3 }}>
                        {new Date(hover.t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </div>
                    {hoverTemp.map(s => s.p && (
                        <div key={s.id} style={{ color: s.color }}>{s.label}: {s.p.value.toFixed(1)}°C</div>
                    ))}
                    {hoverBool && hoverBool.length > 0 && (
                        <div style={{ marginTop: 3, paddingTop: 3, borderTop: `1px solid ${C.border}`, display: "flex", gap: 8 }}>
                            {hoverBool.map(s => s.p && (
                                <span key={s.id} style={{ color: Number(s.p.value) === 1 ? s.color : C.textFaint }}>
                  {s.label} {Number(s.p.value) === 1 ? "●" : "○"}
                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

//wird von Dashboard.jsx UND View3D.jsx aufgerufen - beide zeigen damit exakt den gleichen Verlauf
export default function DetailDrawer({ device, idToken, onClose }) {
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

    return (
        <div style={{
            position: "fixed", inset: 0, zIndex: 50,
            background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
            padding: 16,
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
            }}>

                <div style={{
                    padding: "14px 20px 12px",
                    borderBottom: `1px solid ${C.border}`,
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    flexShrink: 0,
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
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
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
                            <div style={{ display: "flex", gap: 12, marginBottom: 8, flexWrap: "wrap", flexShrink: 0 }}>
                                {tempVars.map(v => (
                                    <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                        <span style={{ width: 14, height: 3, borderRadius: 999, background: v.color, display: "inline-block" }} />
                                        <span style={{ fontSize: 10, color: C.textMuted, fontFamily: C.mono }}>{v.label}</span>
                                    </div>
                                ))}
                            </div>
                            {/*flex:1 + minHeight als untergrenze - der Chart nutzt damit den ganzen
                verbleibenden Platz im Drawer, egal wie groß das Browserfenster ist*/}
                            <div style={{ flex: 1, minHeight: 160, maxHeight: 420, overflow: "hidden" }}>
                                <HistoryChart seriesData={seriesData} />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
