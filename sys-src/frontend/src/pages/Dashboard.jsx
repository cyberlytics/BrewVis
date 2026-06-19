import { useState, useEffect } from "react"
import { C, TANK_VARS, BK_VARS, PUMPE_VARS } from "./theme"
import { parseBool, timeAgo } from "./utils"
import { API_BASE_URL } from "./config"
import SettingsTab, { SETTINGS_DEFAULTS, loadGlobalSettings } from "./Settings"
import DetailDrawer from "./HistoryView"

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

function TankCard({ tank, onClick }) {
    const isOff  = !tank.einschalten && !tank.autoModus
    const diff   = (tank.istTemp != null && tank.sollTemp != null) ? tank.istTemp - tank.sollTemp : null
    const alarm  = !isOff && diff != null && Math.abs(diff) > 2
    const warn   = !isOff && !alarm && diff != null && Math.abs(diff) > 0.5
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
        //breite wird zentral über App.jsx geregelt (dort wird #root entsperrt) - hier kein eigenes maxWidth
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
