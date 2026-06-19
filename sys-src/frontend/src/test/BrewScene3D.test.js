import { describe, it, expect, vi, beforeEach } from "vitest"

const mockUpdate = vi.fn()
const mockRender = vi.fn()
const mockDispose = vi.fn()
const mockSetSize = vi.fn()
const mockSetPixelRatio = vi.fn()

vi.mock("three", () => {
    class Obj {
        constructor() {
            this.children = []
            this.userData = {}
            this.parent = null
            this.position = { set: vi.fn() }
            this.rotation = {}
            this.castShadow = false
            this.receiveShadow = false
        }

        add(child) {
            child.parent = this
            this.children.push(child)
        }

        lookAt() {}
    }

    class Scene extends Obj {
        constructor() {
            super()
            this.background = null
            this.fog = null
        }
    }

    class Group extends Obj {}

    class Mesh extends Obj {
        constructor(geo, mat) {
            super()
            this.geometry = geo
            this.material = mat
        }
    }

    class Material {
        constructor(opts = {}) {
            Object.assign(this, opts)
            this.color = {
                setHex: vi.fn(),
            }
            this.emissive = {
                setHex: vi.fn(),
            }
            this.opacity = opts.opacity ?? 1
            this.emissiveIntensity = opts.emissiveIntensity ?? 0
        }
    }

    class Color {
        constructor(hex) {
            this.hex = hex
        }

        setHSL() {
            this.hex = 0x123456
        }

        getHex() {
            return this.hex ?? 0x123456
        }
    }

    class Camera extends Obj {
        constructor() {
            super()
            this.aspect = 1
            this.updateProjectionMatrix = vi.fn()
        }
    }

    class WebGLRenderer {
        constructor({ canvas }) {
            this.domElement = canvas
            this.shadowMap = {}
            this.setPixelRatio = mockSetPixelRatio
            this.setSize = mockSetSize
            this.render = mockRender
            this.dispose = mockDispose
        }
    }

    class Clock {
        getElapsedTime() {
            return 1
        }
    }

    class Raycaster {
        setFromCamera = vi.fn()
        intersectObjects = vi.fn(() => [])
    }

    class Vector2 {
        constructor() {
            this.x = 0
            this.y = 0
        }
    }

    class Vector3 {
        constructor(x, y, z) {
            this.x = x
            this.y = y
            this.z = z
        }

        project() {
            this.x = 0
            this.y = 0
            this.z = 0
        }
    }

    return {
        Scene,
        Group,
        Mesh,
        Color,
        PerspectiveCamera: Camera,
        WebGLRenderer,
        Clock,
        Raycaster,
        Vector2,
        Vector3,
        Fog: class {},
        HemisphereLight: class extends Obj {},
        AmbientLight: class extends Obj {},
        DirectionalLight: class extends Obj {
            constructor() {
                super()
                this.shadow = {
                    mapSize: { set: vi.fn() },
                    camera: {},
                }
            }
        },
        PointLight: class extends Obj {},
        PlaneGeometry: class {},
        GridHelper: class extends Obj {},
        BoxGeometry: class {},
        ConeGeometry: class {},
        CylinderGeometry: class {},
        TorusGeometry: class {},
        SphereGeometry: class {},
        MeshStandardMaterial: Material,
        MeshPhysicalMaterial: Material,
        MeshBasicMaterial: Material,
        DoubleSide: "DoubleSide",
        BackSide: "BackSide",
        PCFSoftShadowMap: "PCFSoftShadowMap",
        ACESFilmicToneMapping: "ACESFilmicToneMapping",
    }
})

vi.mock("three/examples/jsm/controls/OrbitControls.js", () => ({
    OrbitControls: class {
        constructor() {
            this.update = mockUpdate
            this.target = {
                x: 0,
                y: 0,
                z: 0,
                set: vi.fn(),
            }
        }
    },
}))

import { BrewScene3D } from "../pages/BrewScene3D"

beforeEach(() => {
    vi.clearAllMocks()

    global.requestAnimationFrame = vi.fn(() => 1)
    global.cancelAnimationFrame = vi.fn()
    global.performance = {
        now: vi.fn(() => 0),
    }
})

function createCanvas() {
    const root = document.createElement("div")
    const canvas = document.createElement("canvas")

    Object.defineProperty(canvas, "clientWidth", {
        value: 800,
        configurable: true,
    })

    Object.defineProperty(canvas, "clientHeight", {
        value: 500,
        configurable: true,
    })

    canvas.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 500,
    })

    root.appendChild(canvas)
    document.body.appendChild(root)

    return canvas
}

describe("BrewScene3D", () => {
    it("initialisiert Szene, Tanks, Kessel und Labels", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()

        expect(scene.tanks.size).toBe(6)
        expect(scene.kettle).toBeTruthy()
        expect(scene.labels.size).toBe(7)
        expect(mockSetSize).toHaveBeenCalledWith(800, 500)
        expect(mockRender).toHaveBeenCalled()
    })

    it("aktualisiert Tank- und Kesselwerte", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()

        scene.updateValues({
            tanks: [
                {
                    id: 1,
                    istTemp: 25,
                    sollTemp: 20,
                    einschalten: true,
                },
                {
                    id: 2,
                    istTemp: 20,
                    sollTemp: 20,
                    einschalten: false,
                },
            ],
            bk: {
                istTemp: 80,
                sollTemp: 70,
                einschalten: true,
                ausgHeizung: true,
            },
        })

        expect(scene.labels.get("tank-1").innerHTML).toContain("25.0°C")
        expect(scene.labels.get("brewkettle").innerHTML).toContain("Braukessel")
        expect(scene.kettle.heatRingMat.emissiveIntensity).toBeGreaterThan(0.3)
    })

    it("ignoriert updateValues bei fehlenden Daten", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()

        expect(() => scene.updateValues({ tanks: null, bk: null })).not.toThrow()
    })

    it("ändert Größe über resize", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()
        scene.resize(1000, 600)

        expect(scene.camera.aspect).toBe(1000 / 600)
        expect(scene.camera.updateProjectionMatrix).toHaveBeenCalled()
        expect(mockSetSize).toHaveBeenCalledWith(1000, 600)
    })

    it("focusOn startet Kamera-Animation", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()
        scene.focusOn(10, 20, 30)

        expect(requestAnimationFrame).toHaveBeenCalled()
    })

    it("destroy entfernt Labels und disposed Renderer", () => {
        const canvas = createCanvas()
        const scene = new BrewScene3D(canvas, vi.fn())

        scene.init()
        scene.destroy()

        expect(cancelAnimationFrame).toHaveBeenCalled()
        expect(mockDispose).toHaveBeenCalled()
    })
})
