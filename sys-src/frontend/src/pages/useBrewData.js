import { useState, useEffect, useRef } from "react"

const API_BASE_URL = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod"

//1:1 aus Dashboard.jsx übernommen
async function fetchLatest(sensorId, idToken) {
  const url = `${API_BASE_URL}/data?sensorId=${encodeURIComponent(sensorId)}&hours=1`
  const res = await fetch(url, { headers: { Authorization: idToken } })
  if (!res.ok) throw new Error(`API-Fehler ${res.status} für ${sensorId}`)
  const data = await res.json()
  if (!data || data.length === 0) return null
  return data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0]
}

//genau die gleichen IDs wie in Dashboard.jsx loadLiveData()
export function useBrewData(idToken) {
  const [tanks,    setTanks]    = useState(null)
  const [bk,       setBk]       = useState(null)
  const [pumpe,    setPumpe]    = useState(null)
  const [lastSeen, setLastSeen] = useState(null)
  const [loading,  setLoading]  = useState(true)
  const running = useRef(true)

  async function loadLiveData() {
    //tanks - exakt wie Dashboard.jsx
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
        sollTemp:    sollT ? parseFloat(sollT.value)  : null,
        autoModus:   am    ? am.value  === 1 || am.value  === true : false,
        einschalten: ein   ? ein.value === 1 || ein.value === true : false,
        handVentil:  hv    ? hv.value  === 1 || hv.value  === true : false,
      })
    }
    if (running.current) setTanks([...tankData])

    //kessel - exakt wie Dashboard.jsx
    const [bkIst, bkSoll, bkAuto, bkEin, bkH] = await Promise.all([
      fetchLatest("BK_Ist",  idToken),
      fetchLatest("BK_Soll", idToken),
      fetchLatest("BK_Auto", idToken),
      fetchLatest("BK_Ein",  idToken),
      fetchLatest("BK_A_H",  idToken),
    ])
    if (running.current) setBk({
      istTemp:     bkIst  ? parseFloat(bkIst.value)  : null,
      sollTemp:    bkSoll ? parseFloat(bkSoll.value)  : null,
      autoModus:   bkAuto ? bkAuto.value === 1 || bkAuto.value === true : false,
      einschalten: bkEin  ? bkEin.value  === 1 || bkEin.value  === true : false,
      ausgHeizung: bkH    ? bkH.value    === 1 || bkH.value    === true : false,
    })

    //pumpe - exakt wie Dashboard.jsx
    const [p1Run, p1Val, cwpRun, cwpVal, tBoiler, tHeatEx] = await Promise.all([
      fetchLatest("P1_Run",   idToken),
      fetchLatest("P1_Val",   idToken),
      fetchLatest("CWP_Run",  idToken),
      fetchLatest("CWP_Val",  idToken),
      fetchLatest("T_Boiler", idToken),
      fetchLatest("T_HeatEx", idToken),
    ])
    if (running.current) setPumpe({
      p1Run:   p1Run  ? p1Run.value  === 1 || p1Run.value  === true : false,
      p1Val:   p1Val  ? parseFloat(p1Val.value).toFixed(0)  : "—",
      cwpRun:  cwpRun ? cwpRun.value === 1 || cwpRun.value === true : false,
      cwpVal:  cwpVal ? parseFloat(cwpVal.value).toFixed(0) : "—",
      tBoiler: tBoiler ? parseFloat(tBoiler.value).toFixed(1) : "—",
      tHeatEx: tHeatEx ? parseFloat(tHeatEx.value).toFixed(1) : "—",
    })

    if (bkIst && running.current) setLastSeen(bkIst.timestamp)
    if (running.current) setLoading(false)
  }

  useEffect(() => {
    running.current = true
    loadLiveData().catch(err => console.error("[useBrewData] poll fehler:", err))
    const iv = setInterval(() => {
      loadLiveData().catch(() => {})
    }, 15000)
    return () => {
      running.current = false
      clearInterval(iv)
    }
  }, [idToken])

  return { tanks, bk, pumpe, lastSeen, loading }
}
