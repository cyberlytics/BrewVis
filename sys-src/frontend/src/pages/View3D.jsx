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

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf1f5f9)
    scene.fog = new THREE.Fog(0xf1f5f9, 220, 420)

    const aspect = canvas.clientWidth / canvas.clientHeight
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 800)
    camera.position.set(110, 90, 130)
    camera.lookAt(50, 18, 0)

    scene.add(new THREE.AmbientLight(0xffffff, 0.8))
    const sun = new THREE.DirectionalLight(0xfff4e2, 1.0)
    sun.position.set(60, 130, 80)
    scene.add(sun)

    //boden
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 400),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    const grid = new THREE.GridHelper(400, 40, 0xc8d4e0, 0xd8e4ee)
    grid.position.y = 0.02
    scene.add(grid)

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

    //resize observer - https://stackoverflow.com/a/60678439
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
