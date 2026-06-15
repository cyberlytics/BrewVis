/**
 * BrewScene3D - Three.js Brauerei-Visualisierung
 * three wird als npm-paket importiert (nicht CDN), weil vite
 * dynamic imports von externen URLs nicht mag
 */
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

const STATUS_COLORS = {
  ok:   0x4ec57a,
  warn: 0xf0b73f,
  crit: 0xe2533b,
  idle: 0x4a5568,
}

const TANKS_CONFIG = [
  { id: 1, x: 18, z: 0 },
  { id: 2, x: 34, z: 0 },
  { id: 3, x: 50, z: 0 },
  { id: 4, x: 66, z: 0 },
  { id: 5, x: 82, z: 0 },
  { id: 6, x: 98, z: 0 },
]

//temp -> hex farbe. kalt=blau, warm=rot. bereich -2..24 grad
function tempToHex(temp) {
  if (temp == null) return 0x94a3b1
  const t = Math.max(0, Math.min(1, (temp + 2) / 26))
  const hue = 0.62 * (1 - t)
  const c = new THREE.Color()
  c.setHSL(hue, 0.65, 0.52)
  return c.getHex()
}

function classifyStatus(ist, soll, isTank) {
  if (ist == null || soll == null) return "idle"
  const d = Math.abs(ist - soll)
  if (isTank) return d >= 5 ? "crit" : d >= 2 ? "warn" : "ok"
  return d >= 8 ? "crit" : d >= 3 ? "warn" : "ok"
}

export class BrewScene3D {
  constructor(canvas, onTankClick) {
    this.canvas      = canvas
    this.onTankClick = onTankClick || (() => {})
    this.tanks       = new Map()   //tankId -> { group, glowMat, liquidMat }
    this.kettle      = null        //{ group, heatRingMat }
    this.labels      = new Map()   //id -> domElement
    this.labelsRoot  = null
    this._raf        = null
    this._clock      = new THREE.Clock()
    this._interactables = []
    this._raycaster  = new THREE.Raycaster()
    this._pointer    = new THREE.Vector2()
  }

  init() {
    this._initRenderer()
    this._initScene()
    this._initLights()
    this._initGround()
    this._buildTanks()
    this._buildKettle()
    this._initControls()
    this._initRaycaster()
    this._initLabelsDOM()
    this._loop()
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas:    this.canvas,
      antialias: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.95
  }

  _initScene() {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0xf1f5f9)
    this.scene.fog = new THREE.Fog(0xf1f5f9, 220, 420)

    const aspect = this.canvas.clientWidth / this.canvas.clientHeight
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 800)
    this.camera.position.set(110, 90, 130)
    this.camera.lookAt(50, 18, 0)
  }

  _initLights() {
    this.scene.add(new THREE.HemisphereLight(0xfff6e8, 0xd8ccb4, 0.95))
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.35))

    const sun = new THREE.DirectionalLight(0xfff4e2, 1.05)
    sun.position.set(60, 130, 80)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left   = -100; sun.shadow.camera.right = 100
    sun.shadow.camera.top    =  100; sun.shadow.camera.bottom = -100
    sun.shadow.bias = -0.0005
    this.scene.add(sun)

    const fill = new THREE.PointLight(0x9cc0dd, 0.28, 240)
    fill.position.set(50, -10, 30)
    this.scene.add(fill)

    const rim = new THREE.PointLight(0xe09a5e, 0.35, 240)
    rim.position.set(-30, 45, 70)
    this.scene.add(rim)
  }

  _initGround() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 400),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92, metalness: 0.04 })
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)

    const grid = new THREE.GridHelper(400, 40, 0xc8d4e0, 0xd8e4ee)
    grid.position.y = 0.02
    this.scene.add(grid)
  }

  _buildTanks() {
    const R = 3.4

    TANKS_CONFIG.forEach(spec => {
      const group = new THREE.Group()

      //standfüße
      const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.7 })
      const legGeo = new THREE.BoxGeometry(0.7, 5.5, 0.7)
      for (const [lx, lz] of [[R*0.78, R*0.78], [-R*0.78, R*0.78], [R*0.78, -R*0.78], [-R*0.78, -R*0.78]]) {
        const leg = new THREE.Mesh(legGeo, legMat)
        leg.position.set(lx, 2.75, lz)
        leg.castShadow = true
        group.add(leg)
      }

      const coneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.75 })

      //konischer boden
      const cone = new THREE.Mesh(new THREE.ConeGeometry(R, 3.6, 24, 1, true), coneMat)
      cone.rotation.x = Math.PI
      cone.position.y = 7.3
      cone.castShadow = true
      group.add(cone)

      //zylinder - leicht transparent
      const cylMat = new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8, roughness: 0.22, metalness: 0.7,
        transparent: true, opacity: 0.78, side: THREE.DoubleSide,
      })
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 12, 24, 1, true), cylMat)
      cyl.position.y = 14.9
      cyl.castShadow = true
      group.add(cyl)

      //innere flüssigkeit, farbe = temperatur
      const liquidMat = new THREE.MeshStandardMaterial({
        color: STATUS_COLORS.idle, roughness: 0.4, metalness: 0.1,
        transparent: true, opacity: 0.55,
        emissive: STATUS_COLORS.idle, emissiveIntensity: 0.2,
      })
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.3, R - 0.3, 11, 20), liquidMat)
      liquid.position.y = 14.9
      group.add(liquid)

      //ringe
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.65 })
      for (const by of [9, 13, 17]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.13, 6, 28), bandMat)
        band.position.y = by
        band.rotation.x = Math.PI / 2
        group.add(band)
      }

      //kuppel
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), coneMat)
      dome.position.y = 20.9
      dome.castShadow = true
      group.add(dome)

      //status-glow
      const glowMat = new THREE.MeshBasicMaterial({
        color: STATUS_COLORS.idle, transparent: true, opacity: 0.0,
        side: THREE.BackSide, depthWrite: false,
      })
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.05, R * 1.05, 12, 24, 1, true), glowMat)
      glow.position.y = 14.9
      group.add(glow)

      group.position.set(spec.x, 0, spec.z)
      group.userData.interactiveId = `tank-${spec.id}`

      this.scene.add(group)
      this._interactables.push(group)
      this.tanks.set(spec.id, { group, glowMat, liquidMat })
    })
  }

  _buildKettle() {
    const group = new THREE.Group()

    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb87333, roughness: 0.28, metalness: 0.82,
      emissive: 0x3d1a00, emissiveIntensity: 0.15,
    })

    const body = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 11, 28), copperMat)
    body.position.y = 9
    body.castShadow = true
    group.add(body)

    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), copperMat)
    dome.position.y = 14.5
    dome.castShadow = true
    group.add(dome)

    //heizring - leuchtet wenn kessel aktiv
    const heatRingMat = new THREE.MeshStandardMaterial({
      color: 0xff6622, roughness: 0.3, metalness: 0.5,
      emissive: 0x2a1a10, emissiveIntensity: 0.1,
    })
    const heatRing = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.4, 8, 32), heatRingMat)
    heatRing.position.y = 3.5
    heatRing.rotation.x = Math.PI / 2
    group.add(heatRing)

    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.7 })
    for (const [lx, lz] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.5, 0.8), legMat)
      leg.position.set(lx, 2.75, lz)
      leg.castShadow = true
      group.add(leg)
    }

    group.position.set(-2, 0, 0)
    group.userData.interactiveId = "brewkettle"

    this.scene.add(group)
    this._interactables.push(group)
    this.kettle = { group, heatRingMat }
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.07
    this.controls.minDistance   = 30
    this.controls.maxDistance   = 280
    this.controls.maxPolarAngle = Math.PI / 2.05
    this.controls.target.set(50, 18, 0)
  }

  _initRaycaster() {
    this.renderer.domElement.addEventListener("click", e => {
      const rect = this.renderer.domElement.getBoundingClientRect()
      this._pointer.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1
      this._pointer.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1

      this._raycaster.setFromCamera(this._pointer, this.camera)
      const hits = this._raycaster.intersectObjects(this._interactables, true)

      for (const h of hits) {
        let o = h.object
        while (o && !o.userData?.interactiveId) o = o.parent
        if (o?.userData?.interactiveId) {
          this.onTankClick(o.userData.interactiveId)
          return
        }
      }
      this.onTankClick(null)
    })
  }

  _initLabelsDOM() {
    const div = document.createElement("div")
    div.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;overflow:hidden;"
    this.canvas.parentElement.appendChild(div)
    this.labelsRoot = div

    const allIds = [...TANKS_CONFIG.map(t => `tank-${t.id}`), "brewkettle"]
    for (const id of allIds) {
      const el = document.createElement("div")
      el.style.cssText = `
        position:absolute;
        background:rgba(255,255,255,0.94);
        border:1px solid #e5e7eb;
        border-radius:6px;
        padding:5px 9px;
        font-family:'DM Mono',monospace;
        font-size:12px;
        color:#111827;
        white-space:nowrap;
        transform:translate(-50%,-100%);
        pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,0.08);
        opacity:0;
        transition:opacity 0.2s;
      `
      div.appendChild(el)
      this.labels.set(id, el)
    }
  }

  //wird von View3D.jsx aufgerufen wenn neue daten da sind
  //erwartet dasselbe format wie useBrewData zurückgibt: { tanks, bk }
  updateValues({ tanks, bk }) {
    if (!tanks || !bk) return

    tanks.forEach(t => {
      const id  = `tank-${t.id}`
      const stat = t.einschalten ? classifyStatus(t.istTemp, t.sollTemp, true) : "idle"
      const entry = this.tanks.get(t.id)
      if (!entry) return

      const col = STATUS_COLORS[stat] ?? STATUS_COLORS.idle
      entry.glowMat.color.setHex(col)
      entry.glowMat.opacity = stat === "crit" ? 0.3 : stat === "warn" ? 0.15 : stat === "ok" ? 0.07 : 0.0

      if (t.istTemp != null) {
        entry.liquidMat.color.setHex(tempToHex(t.istTemp))
        entry.liquidMat.emissive.setHex(tempToHex(t.istTemp))
        entry.liquidMat.opacity = 0.6
      } else {
        entry.liquidMat.opacity = 0.25
      }

      //label
      const lbl = this.labels.get(id)
      if (lbl) {
        const dot = { ok:"🟢", warn:"🟡", crit:"🔴", idle:"⚪" }[stat] || "⚪"
        const tmp = t.istTemp != null ? `${t.istTemp.toFixed(1)}°C` : "--"
        const sol = t.sollTemp != null ? `<br/><span style="opacity:0.5;font-size:10px">Soll ${t.sollTemp.toFixed(1)}°C</span>` : ""
        lbl.innerHTML = `<span style="opacity:0.55;font-size:10px">T${t.id}</span><br/>${dot} ${tmp}${sol}`
        lbl.style.opacity = "1"
        lbl.style.borderColor = stat === "crit" ? "rgba(226,83,59,0.6)" : stat === "warn" ? "rgba(240,183,63,0.5)" : "rgba(96,165,250,0.3)"
      }
    })

    //kessel
    const bkStat = bk.einschalten ? classifyStatus(bk.istTemp, bk.sollTemp, false) : "idle"
    if (this.kettle) {
      const hm = this.kettle.heatRingMat
      if (bk.ausgHeizung && bk.einschalten) {
        hm.emissiveIntensity = 0.55
        hm.emissive.setHex(0xff6622)
      } else {
        hm.emissiveIntensity = 0.08
        hm.emissive.setHex(0x2a1a10)
      }
    }

    const bkLbl = this.labels.get("brewkettle")
    if (bkLbl) {
      const dot = { ok:"🟢", warn:"🟡", crit:"🔴", idle:"⚪" }[bkStat] || "⚪"
      const tmp = bk.istTemp != null ? `${bk.istTemp.toFixed(1)}°C` : "--"
      const sol = bk.sollTemp != null ? `<br/><span style="opacity:0.5;font-size:10px">Soll ${bk.sollTemp.toFixed(1)}°C</span>` : ""
      const heat = bk.ausgHeizung ? `<br/><span style="color:#f97316;font-size:10px">🔥 Heizung</span>` : ""
      bkLbl.innerHTML = `<span style="opacity:0.55;font-size:10px">Braukessel</span><br/>${dot} ${tmp}${sol}${heat}`
      bkLbl.style.opacity = "1"
    }
  }

  _updateLabelPositions() {
    const w = this.renderer.domElement.clientWidth
    const h = this.renderer.domElement.clientHeight

    const project = (wx, wy, wz) => {
      const v = new THREE.Vector3(wx, wy, wz)
      v.project(this.camera)
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, behind: v.z > 1 }
    }

    TANKS_CONFIG.forEach(spec => {
      const lbl = this.labels.get(`tank-${spec.id}`)
      if (!lbl) return
      const p = project(spec.x, 26, spec.z)
      if (p.behind) { lbl.style.opacity = "0"; return }
      lbl.style.left = `${p.x}px`
      lbl.style.top  = `${p.y}px`
    })

    const bkLbl = this.labels.get("brewkettle")
    if (bkLbl) {
      const p = project(-2, 22, 0)
      if (p.behind) { bkLbl.style.opacity = "0"; return }
      bkLbl.style.left = `${p.x}px`
      bkLbl.style.top  = `${p.y}px`
    }
  }

  _loop() {
    const elapsed = this._clock.getElapsedTime()
    const pulse = (Math.sin(elapsed * 2.5) + 1) * 0.5

    this.controls.update()
    this._updateLabelPositions()

    //heizring pulsiert wenn an
    if (this.kettle?.heatRingMat?.emissiveIntensity > 0.3) {
      this.kettle.heatRingMat.emissiveIntensity = 0.45 + pulse * 0.35
    }

    this.renderer.render(this.scene, this.camera)
    this._raf = requestAnimationFrame(() => this._loop())
  }

  resize(w, h) {
    if (!this.renderer || !this.camera) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  focusOn(worldX, worldY, worldZ) {
    const start = {
      cx: this.camera.position.x, cy: this.camera.position.y, cz: this.camera.position.z,
      tx: this.controls.target.x, ty: this.controls.target.y, tz: this.controls.target.z,
    }
    const end = { tx: worldX, ty: worldY, tz: worldZ, cx: worldX, cy: worldY + 55, cz: worldZ + 80 }
    const dur = 800, t0 = performance.now()
    const ease = t => 1 - Math.pow(1 - t, 3)
    const step = now => {
      const t = Math.min(1, (now - t0) / dur)
      const e = ease(t)
      this.camera.position.set(
        start.cx + (end.cx - start.cx) * e,
        start.cy + (end.cy - start.cy) * e,
        start.cz + (end.cz - start.cz) * e,
      )
      this.controls.target.set(
        start.tx + (end.tx - start.tx) * e,
        start.ty + (end.ty - start.ty) * e,
        start.tz + (end.tz - start.tz) * e,
      )
      this.controls.update()
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf)
    this.labelsRoot?.parentElement?.removeChild(this.labelsRoot)
    this.renderer?.dispose()
  }
}
