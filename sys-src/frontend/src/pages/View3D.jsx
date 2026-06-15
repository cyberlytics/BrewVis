import { useState, useEffect, useRef, useCallback } from "react"
import { useBrewData } from "./useBrewData"
import { BrewScene3D } from "./BrewScene3D"
import { DetailDrawer, timeAgo } from "./Dashboard"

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
  green:     "#16a34a",
  mono:      "'DM Mono', monospace",
  sans:      "'DM Sans', sans-serif",
}

const TANK_VARS_3D = (n) => [
  { id: `T${n}_IstT`,  label: "Ist-Temp",  color: C.teal,    bool: false },
  { id: `T${n}_SollT`, label: "Soll-Temp", color: "#94a3b8", bool: false },
  { id: `T${n}_AM`,    label: "Auto",      color: "#4f46e5", bool: true },
  { id: `T${n}_Ein`,   label: "Ein",       color: C.amber,   bool: true },
  { id: `T${n}_HV`,    label: "Hand",      color: "#9333ea", bool: true },
]

const BK_VARS_3D = [
  { id: "BK_Ist",  label: "Ist-Temp",  color: C.amber,   bool: false },
  { id: "BK_Soll", label: "Soll-Temp", color: "#94a3b8", bool: false },
  { id: "BK_Auto", label: "Auto",      color: "#4f46e5", bool: true },
  { id: "BK_Ein",  label: "Ein",       color: C.teal,    bool: true },
]

function classifyStatus(ist, soll, isTank) {
  if (ist == null || soll == null) return "idle"
  const d = Math.abs(ist - soll)
  if (isTank) return d >= 5 ? "crit" : d >= 2 ? "warn" : "ok"
  return d >= 8 ? "crit" : d >= 3 ? "warn" : "ok"
}

function statusColor(stat) {
  return { ok: C.green, warn: C.amber, crit: C.red, idle: C.textFaint }[stat] ?? C.textFaint
}

//kleine farbige dots für ein/auto/hand status
function StatusDots({ auto, ein, hand }) {
  const dot = (on, color, label) => (
    <span title={label} style={{
      display: "inline-block", width: 6, height: 6, borderRadius: "50%",
      background: on ? color : C.borderStrong,
      flexShrink: 0,
    }} />
  )
  return (
    <span style={{ display: "flex", gap: 3, alignItems: "center" }}>
      {dot(auto, "#4f46e5", "Auto")}
      {dot(ein,  C.teal,    "Ein")}
      {dot(hand, "#9333ea", "Hand")}
    </span>
  )
}

function TankStatusBar({ tanks, bk }) {
  if (!tanks) return null
  const bkStat = bk?.einschalten ? classifyStatus(bk.istTemp, bk.sollTemp, false) : "idle"

  return (
    <div style={{
      position: "absolute", top: 16, right: 16,
      display: "flex", flexDirection: "column", gap: 4, zIndex: 10,
    }}>
      {tanks.map(t => {
        const stat = t.einschalten ? classifyStatus(t.istTemp, t.sollTemp, true) : "idle"
        return (
          <div key={t.id} style={{
            display: "flex", alignItems: "center", gap: 6,
            background: "rgba(255,255,255,0.92)",
            border: `1px solid ${stat === "crit" ? "#fca5a5" : stat === "warn" ? "#fcd34d" : C.border}`,
            borderRadius: 6, padding: "3px 10px",
            fontFamily: C.mono, fontSize: 11, color: C.textMuted,
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}>
            <span style={{ color: statusColor(stat), fontSize: 8 }}>●</span>
            <span style={{ color: C.text, minWidth: 16 }}>T{t.id}</span>
            <span style={{ color: statusColor(stat), minWidth: 52, fontWeight: 500 }}>
              {t.istTemp != null ? `${t.istTemp.toFixed(1)}°C` : "—"}
            </span>
            <StatusDots auto={t.autoModus} ein={t.einschalten} hand={t.handVentil} />
          </div>
        )
      })}
      {bk && (
        <div style={{
          display: "flex", alignItems: "center", gap: 6,
          background: "rgba(255,255,255,0.92)",
          border: `1px solid ${C.border}`,
          borderRadius: 6, padding: "3px 10px",
          fontFamily: C.mono, fontSize: 11, color: C.textMuted,
          marginTop: 4, boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
        }}>
          <span style={{ color: statusColor(bkStat), fontSize: 8 }}>●</span>
          <span style={{ color: "#c87341", fontWeight: 500, minWidth: 16 }}>BK</span>
          <span style={{ color: statusColor(bkStat), minWidth: 52, fontWeight: 500 }}>
            {bk.istTemp != null ? `${bk.istTemp.toFixed(1)}°C` : "—"}
          </span>
          <StatusDots auto={bk.autoModus} ein={bk.einschalten} hand={false} />
        </div>
      )}
    </div>
  )
}

export default function View3D({ onSwitchDashboard, idToken }) {
  const canvasRef    = useRef(null)
  const sceneRef     = useRef(null)
  const containerRef = useRef(null)
  const [selectedId,   setSelectedId]   = useState(null)
  const [drawerDevice, setDrawerDevice] = useState(null)
  const [sceneError,   setSceneError]   = useState(null)

  const { tanks, bk, lastSeen, loading } = useBrewData(idToken)

  //drawer-device bauen - tanks/bk als parameter übergeben damit kein stale closure
  function buildDevice(id, curTanks, curBk) {
    if (!id) return null
    if (id === "brewkettle") {
      if (!curBk) return null
      return { ...curBk, label: "Braukessel", short: "BK", vars: BK_VARS_3D }
    }
    const n = parseInt(id.replace("tank-", ""))
    const t = curTanks?.find(x => x.id === n)
    if (!t) return null
    return { ...t, label: `Kühltank ${n}`, short: `T${n}`, vars: TANK_VARS_3D(n) }
  }

  //scene init - einmalig beim mount
  useEffect(() => {
    if (!canvasRef.current) return
    let destroyed = false

    try {
      const scene = new BrewScene3D(canvasRef.current, id => {
        setSelectedId(id)
        //tanks/bk hier noch null - drawer-update kommt über den useEffect unten
        if (!id || !scene) return
        if (id === "brewkettle") {
          scene.focusOn(-2, 10, 0)
        } else {
          const n = parseInt(id.replace("tank-", ""))
          const xMap = { 1:18, 2:34, 3:50, 4:66, 5:82, 6:98 }
          scene.focusOn(xMap[n] ?? 50, 12, 0)
        }
      })
      scene.init()
      if (destroyed) { scene.destroy(); return }
      sceneRef.current = scene
    } catch (err) {
      if (!destroyed) setSceneError(err.message)
      console.error("[View3D] scene init:", err)
    }

    return () => {
      destroyed = true
      sceneRef.current?.destroy()
      sceneRef.current = null
    }
  }, [])

  //scene live-daten updaten
  useEffect(() => {
    if (sceneRef.current && tanks && bk) {
      sceneRef.current.updateValues({ tanks, bk })
    }
  }, [tanks, bk])

  //drawer-device aktuell halten wenn daten kommen oder wenn angeklickt wird
  //selectedId als dep damit beim ersten klick der drawer sofort aufgeht
  useEffect(() => {
    const dev = buildDevice(selectedId, tanks, bk)
    setDrawerDevice(dev)
  }, [selectedId, tanks, bk])

  //resize
  useEffect(() => {
    if (!containerRef.current) return
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      sceneRef.current?.resize(width, height)
    })
    obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [])

  const isLive = lastSeen && (Date.now() - new Date(lastSeen)) < 45000

  const navBtn = (active) => ({
    padding: "5px 14px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
    border: "1px solid",
    borderColor: active ? C.teal : C.border,
    background:  active ? C.tealLight : "transparent",
    color:       active ? C.teal : C.textMuted,
    cursor: "pointer",
  })

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: C.sans, color: C.text }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      <style>{`html,body{margin:0;padding:0;background:${C.bg};}*{box-sizing:border-box;}`}</style>

      {/*topbar - identisch zu Dashboard*/}
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 30,
        height: 50,
        background: "rgba(248,249,250,0.95)", backdropFilter: "blur(10px)",
        borderBottom: `1px solid ${C.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Brew<span style={{ color: C.teal }}>Vis</span>
          </span>
          <div style={{ width: 1, height: 16, background: C.border }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 7, height: 7, borderRadius: "50%", display: "inline-block",
              background: loading ? C.textFaint : isLive ? C.teal : C.red,
              boxShadow: isLive ? "0 0 0 2px rgba(13,148,136,0.2)" : "none",
            }} />
            <span style={{ fontSize: 12, fontFamily: C.mono, color: loading ? C.textFaint : isLive ? C.teal : C.red }}>
              {loading ? "Verbinde..." : isLive ? "Live" : "Verbindung unterbrochen"}
            </span>
            {lastSeen && (
              <span style={{ fontSize: 11, fontFamily: C.mono, color: C.textFaint }}>
                · {timeAgo(lastSeen)}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={onSwitchDashboard} style={navBtn(false)}>Dashboard</button>
          <button style={navBtn(true)}>3D-Ansicht</button>
          {/*einstellungen geht zurück zu dashboard und öffnet den einstellungen-tab*/}
          <button onClick={() => {
              localStorage.setItem("brewvis-nav-tab", "einstellungen")
              onSwitchDashboard()
            }} style={navBtn(false)}>Einstellungen</button>
        </div>
      </div>

      <div ref={containerRef} style={{
        position: "fixed", top: 50, left: 0, right: 0, bottom: 0, overflow: "hidden",
      }}>
        <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />

        {tanks && bk && <TankStatusBar tanks={tanks} bk={bk} />}

        {!sceneError && !tanks && (
          <div style={{
            position: "absolute", inset: 0,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: C.bg, fontFamily: C.mono, color: C.textMuted, gap: 12,
          }}>
            <div style={{
              width: 32, height: 32,
              border: `2px solid ${C.border}`, borderTop: `2px solid ${C.teal}`,
              borderRadius: "50%", animation: "spin3d 0.8s linear infinite",
            }} />
            <div style={{ fontSize: 13 }}>Lade Brauereidaten...</div>
            <style>{`@keyframes spin3d { to { transform:rotate(360deg) } }`}</style>
          </div>
        )}

        {sceneError && (
          <div style={{
            position: "absolute", inset: 0,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: C.bg, fontFamily: C.mono, color: C.red, gap: 8, padding: 24, textAlign: "center",
          }}>
            <div style={{ fontSize: 14 }}>3D-Ansicht nicht verfügbar</div>
            <div style={{ fontSize: 11, color: C.textMuted, maxWidth: 400 }}>{sceneError}</div>
            <button onClick={onSwitchDashboard} style={{
              marginTop: 16, padding: "6px 16px", borderRadius: 8, fontSize: 12,
              fontFamily: C.mono, cursor: "pointer",
              background: "transparent", border: `1px solid ${C.border}`, color: C.textMuted,
            }}>Zurück zum Dashboard</button>
          </div>
        )}

        {tanks && !drawerDevice && (
          <div style={{
            position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)",
            fontFamily: C.mono, fontSize: 11, color: C.textFaint,
            pointerEvents: "none", userSelect: "none",
            background: "rgba(255,255,255,0.7)", backdropFilter: "blur(6px)",
            padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.border}`,
          }}>
            Orbit: Maus · Zoom: Scroll · Klick: Details & Verlauf
          </div>
        )}
      </div>

      {drawerDevice && (
        <DetailDrawer
          device={drawerDevice}
          idToken={idToken}
          onClose={() => { setDrawerDevice(null); setSelectedId(null) }}
        />
      )}
    </div>
  )
}
