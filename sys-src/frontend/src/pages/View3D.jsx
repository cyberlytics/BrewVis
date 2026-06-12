import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { useBrewData } from "./useBrewData"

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

const TANK_POSITIONS = [
  { id: 1, x: 18 },
  { id: 2, x: 34 },
  { id: 3, x: 50 },
  { id: 4, x: 66 },
  { id: 5, x: 82 },
  { id: 6, x: 98 },
]

const STATUS_COLORS = {
  ok:   0x4ec57a,
  warn: 0xf0b73f,
  crit: 0xe2533b,
  idle: 0x4a5568,
}

function tempToHex(temp) {
  if (temp == null) return 0x94a3b1
  const t = Math.max(0, Math.min(1, (temp + 2) / 26))
  const hue = 0.62 * (1 - t)
  const c = new THREE.Color()
  c.setHSL(hue, 0.65, 0.52)
  return c.getHex()
}

function classifyStatus(ist, soll) {
  if (ist == null || soll == null) return "idle"
  const d = Math.abs(ist - soll)
  return d >= 5 ? "crit" : d >= 2 ? "warn" : "ok"
}

//baut einen tank und gibt refs auf animierbare materialien zurück
function buildTank(scene, x) {
  const group = new THREE.Group()
  const R = 3.4

  const coneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.75 })
  const legMat  = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.7 })
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.65 })

  const legGeo = new THREE.BoxGeometry(0.7, 5.5, 0.7)
  for (const [lx, lz] of [[R*0.78, R*0.78], [-R*0.78, R*0.78], [R*0.78, -R*0.78], [-R*0.78, -R*0.78]]) {
    const leg = new THREE.Mesh(legGeo, legMat)
    leg.position.set(lx, 2.75, lz)
    leg.castShadow = true
    group.add(leg)
  }

  const cone = new THREE.Mesh(new THREE.ConeGeometry(R, 3.6, 24, 1, true), coneMat)
  cone.rotation.x = Math.PI
  cone.position.y = 7.3
  cone.castShadow = true
  group.add(cone)

  const cylMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8, roughness: 0.22, metalness: 0.7,
    transparent: true, opacity: 0.78, side: THREE.DoubleSide,
  })
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 12, 24, 1, true), cylMat)
  cyl.position.y = 14.9
  cyl.castShadow = true
  group.add(cyl)

  const liquidMat = new THREE.MeshStandardMaterial({
    color: STATUS_COLORS.idle, roughness: 0.4, metalness: 0.1,
    transparent: true, opacity: 0.45,
    emissive: STATUS_COLORS.idle, emissiveIntensity: 0.15,
  })
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.3, R - 0.3, 11, 20), liquidMat)
  liquid.position.y = 14.9
  group.add(liquid)

  for (const by of [9, 13, 17]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.13, 6, 28), bandMat)
    band.position.y = by
    band.rotation.x = Math.PI / 2
    group.add(band)
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    coneMat
  )
  dome.position.y = 20.9
  dome.castShadow = true
  group.add(dome)

  //glow-ring für alarmstatus
  const glowMat = new THREE.MeshBasicMaterial({
    color: STATUS_COLORS.idle, transparent: true, opacity: 0.0,
    side: THREE.BackSide, depthWrite: false,
  })
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(R * 1.05, R * 1.05, 12, 24, 1, true),
    glowMat
  )
  glow.position.y = 14.9
  group.add(glow)

  group.position.set(x, 0, 0)
  scene.add(group)

  return { group, liquidMat, glowMat }
}

function buildKettle(scene) {
  const group = new THREE.Group()
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb87333, roughness: 0.28, metalness: 0.82,
    emissive: 0x3d1a00, emissiveIntensity: 0.15,
  })
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.7 })

  const body = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 11, 28), copperMat)
  body.position.y = 9
  body.castShadow = true
  group.add(body)

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    copperMat
  )
  dome.position.y = 14.5
  dome.castShadow = true
  group.add(dome)

  const heatRingMat = new THREE.MeshStandardMaterial({
    color: 0xff6622, roughness: 0.3, metalness: 0.5,
    emissive: 0x2a1a10, emissiveIntensity: 0.1,
  })
  const heatRing = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.4, 8, 32), heatRingMat)
  heatRing.position.y = 3.5
  heatRing.rotation.x = Math.PI / 2
  group.add(heatRing)

  for (const [lx, lz] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.5, 0.8), legMat)
    leg.position.set(lx, 2.75, lz)
    leg.castShadow = true
    group.add(leg)
  }

  group.position.set(-2, 0, 0)
  scene.add(group)
  return { group, heatRingMat }
}

export default function View3D({ onSwitchDashboard, idToken }) {
  const canvasRef    = useRef(null)
  const containerRef = useRef(null)
  //refs auf die 3d-objekte damit updateValues drauf zugreifen kann
  const tankMeshes = useRef(new Map())
  const kettleRef  = useRef(null)
  const sceneRefs  = useRef(null)

  const { tanks, bk, lastSeen, loading } = useBrewData(idToken)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(canvas.clientWidth, canvas.clientHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.95

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf1f5f9)
    scene.fog = new THREE.Fog(0xf1f5f9, 220, 420)

    const aspect = canvas.clientWidth / canvas.clientHeight
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 800)
    camera.position.set(110, 90, 130)
    camera.lookAt(50, 18, 0)

    scene.add(new THREE.HemisphereLight(0xfff6e8, 0xd8ccb4, 0.95))
    scene.add(new THREE.AmbientLight(0xffffff, 0.35))
    const sun = new THREE.DirectionalLight(0xfff4e2, 1.05)
    sun.position.set(60, 130, 80)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -100; sun.shadow.camera.right = 100
    sun.shadow.camera.top  =  100; sun.shadow.camera.bottom = -100
    sun.shadow.bias = -0.0005
    scene.add(sun)

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 400),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92, metalness: 0.04 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    const grid = new THREE.GridHelper(400, 40, 0xc8d4e0, 0xd8e4ee)
    grid.position.y = 0.02
    scene.add(grid)

    //alle 6 tanks aus der config bauen
    for (const spec of TANK_POSITIONS) {
      const entry = buildTank(scene, spec.x)
      tankMeshes.current.set(spec.id, entry)
    }
    kettleRef.current = buildKettle(scene)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance   = 30
    controls.maxDistance   = 280
    controls.maxPolarAngle = Math.PI / 2.05
    controls.target.set(50, 18, 0)

    sceneRefs.current = { renderer, scene, camera, controls }

    let raf
    function loop() {
      controls.update()
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    loop()

    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    })
    if (containerRef.current) obs.observe(containerRef.current)

    return () => {
      cancelAnimationFrame(raf)
      obs.disconnect()
      renderer.dispose()
    }
  }, [])

  //live-daten in szene schreiben wenn neue daten ankommen
  useEffect(() => {
    if (!tanks || !bk) return

    tanks.forEach(t => {
      const entry = tankMeshes.current.get(t.id)
      if (!entry) return

      const stat = t.einschalten ? classifyStatus(t.istTemp, t.sollTemp) : "idle"
      const col  = STATUS_COLORS[stat] ?? STATUS_COLORS.idle

      entry.glowMat.color.setHex(col)
      entry.glowMat.opacity = stat === "crit" ? 0.3 : stat === "warn" ? 0.15 : stat === "ok" ? 0.07 : 0.0

      if (t.istTemp != null) {
        entry.liquidMat.color.setHex(tempToHex(t.istTemp))
        entry.liquidMat.emissive.setHex(tempToHex(t.istTemp))
        entry.liquidMat.opacity = 0.6
      } else {
        entry.liquidMat.opacity = 0.25
      }
    })

    if (kettleRef.current) {
      const hm = kettleRef.current.heatRingMat
      if (bk.ausgHeizung && bk.einschalten) {
        hm.emissiveIntensity = 0.55
        hm.emissive.setHex(0xff6622)
      } else {
        hm.emissiveIntensity = 0.08
        hm.emissive.setHex(0x2a1a10)
      }
    }
  }, [tanks, bk])

  const isLive = lastSeen && (Date.now() - new Date(lastSeen)) < 45000

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: C.sans }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      <style>{`html,body{margin:0;padding:0;}*{box-sizing:border-box;}`}</style>

      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 30,
        height: 50,
        background: "rgba(248,249,250,0.95)", backdropFilter: "blur(10px)",
        borderBottom: `1px solid ${C.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Brew<span style={{ color: C.teal }}>Vis</span>
          </span>
          <div style={{ width: 1, height: 16, background: C.border }} />
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{
              width: 7, height: 7, borderRadius: "50%",
              background: loading ? C.textFaint : isLive ? C.teal : C.red,
              boxShadow: isLive ? "0 0 0 2px rgba(13,148,136,0.2)" : "none",
              display: "inline-block",
            }} />
            <span style={{ fontSize: 12, fontFamily: C.mono, color: loading ? C.textFaint : isLive ? C.teal : C.red }}>
              {loading ? "Verbinde..." : isLive ? "Live" : "offline"}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={onSwitchDashboard} style={{
            padding: "4px 12px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
            background: "transparent", border: `1px solid ${C.border}`,
            color: C.textMuted, cursor: "pointer",
          }}>Dashboard</button>
          <button style={{
            padding: "4px 12px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
            background: C.tealLight, border: `1px solid ${C.tealBorder}`,
            color: C.teal, cursor: "pointer",
          }}>3D-Ansicht</button>
        </div>
      </div>

      <div ref={containerRef} style={{
        position: "fixed", top: 50, left: 0, right: 0, bottom: 0,
      }}>
        <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />

        {loading && (
          <div style={{
            position: "absolute", inset: 0,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            background: C.bg, fontFamily: C.mono, color: C.textMuted, gap: 12,
          }}>
            <div style={{
              width: 28, height: 28,
              border: `2px solid ${C.border}`, borderTop: `2px solid ${C.teal}`,
              borderRadius: "50%", animation: "spin 0.8s linear infinite",
            }} />
            <div style={{ fontSize: 12 }}>Lade Daten...</div>
            <style>{`@keyframes spin { to { transform:rotate(360deg) } }`}</style>
          </div>
        )}
      </div>
    </div>
  )
}
