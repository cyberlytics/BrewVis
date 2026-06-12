import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

const C = {
  bg:        "#f8f9fa",
  surface:   "#ffffff",
  border:    "#e5e7eb",
  text:      "#111827",
  textMuted: "#6b7280",
  textFaint: "#9ca3af",
  teal:      "#0d9488",
  mono:      "'DM Mono', monospace",
  sans:      "'DM Sans', sans-serif",
}

//tank an position x, z - erstmal einzeln zum testen
function buildTank(scene, x, z) {
  const group = new THREE.Group()
  const R = 3.4

  const coneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.75 })
  const legMat  = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.7 })

  //standbeine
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

  //flüssigkeitsinhalt - grau bis daten da sind
  const liquidMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b1, roughness: 0.4, metalness: 0.1,
    transparent: true, opacity: 0.45,
  })
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.3, R - 0.3, 11, 20), liquidMat)
  liquid.position.y = 14.9
  group.add(liquid)

  //metallringe
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.65 })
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

  group.position.set(x, 0, z)
  scene.add(group)
  return group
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

  //heizring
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
  return group
}

export default function View3D({ onSwitchDashboard }) {
  const canvasRef    = useRef(null)
  const containerRef = useRef(null)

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

    //erstmal nur ein tank zum ausprobieren ob das modell stimmt
    buildTank(scene, 18, 0)
    buildKettle(scene)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance   = 30
    controls.maxDistance   = 280
    controls.maxPolarAngle = Math.PI / 2.05
    controls.target.set(50, 18, 0)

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

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: C.sans }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />

      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 30,
        height: 50,
        background: "rgba(248,249,250,0.95)", backdropFilter: "blur(10px)",
        borderBottom: `1px solid ${C.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px",
      }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>
          Brew<span style={{ color: C.teal }}>Vis</span>
        </span>
        <button onClick={onSwitchDashboard} style={{
          padding: "4px 12px", borderRadius: 8, fontSize: 12, fontFamily: C.mono,
          background: "transparent", border: `1px solid ${C.border}`,
          color: C.textMuted, cursor: "pointer",
        }}>
          Dashboard
        </button>
      </div>

      <div ref={containerRef} style={{
        position: "fixed", top: 50, left: 0, right: 0, bottom: 0,
      }}>
        <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
      </div>
    </div>
  )
}
