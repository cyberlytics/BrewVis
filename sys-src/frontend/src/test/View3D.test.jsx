import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import View3D from "../pages/View3D"


class MockBrewScene3D {
    constructor() {
        return mockScene
    }
}

const mockScene = vi.hoisted(() => ({
    init: vi.fn(),
    destroy: vi.fn(),
    updateValues: vi.fn(),
    resize: vi.fn(),
    focusOn: vi.fn(),
}))

vi.mock("../pages/BrewScene3D", () => ({
    BrewScene3D: class {
        constructor() {
            return mockScene
        }
    },
}))

vi.mock("../pages/HistoryView", () => ({
    default: ({ device, onClose }) => (
        <div>
            <h2>Verlauf Mock</h2>
            <p>{device.label}</p>
            <button onClick={onClose}>Schließen</button>
        </div>
    ),
}))

vi.mock("../pages/useBrewData", () => ({
    useBrewData: vi.fn(() => ({
        loading: false,
        lastSeen: new Date().toISOString(),
        tanks: [
            {
                id: 1,
                istTemp: 25,
                sollTemp: 20,
                autoModus: true,
                einschalten: true,
                handVentil: false,
            },
            {
                id: 2,
                istTemp: 20,
                sollTemp: 20,
                autoModus: false,
                einschalten: false,
                handVentil: false,
            },
        ],
        bk: {
            istTemp: 65,
            sollTemp: 68,
            autoModus: true,
            einschalten: true,
            ausgHeizung: true,
        },
    })),
}))

beforeEach(() => {
    vi.clearAllMocks()

    global.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback
        }

        observe() {
            this.callback([
                {
                    contentRect: {
                        width: 800,
                        height: 500,
                    },
                },
            ])
        }

        disconnect() {}
    }

    Object.defineProperty(window, "localStorage", {
        value: {
            getItem: vi.fn(),
            setItem: vi.fn(),
            removeItem: vi.fn(),
            clear: vi.fn(),
        },
        writable: true,
    })
})

afterEach(() => {
    cleanup()
})

describe("View3D", () => {
    it("rendert Topbar und 3D Ansicht", () => {
        render(<View3D idToken="token" onSwitchDashboard={vi.fn()} />)

        expect(screen.getByText("Brew")).toBeTruthy()
        expect(screen.getByText("Vis")).toBeTruthy()
        expect(screen.getByText("Dashboard")).toBeTruthy()
        expect(screen.getByText("3D-Ansicht")).toBeTruthy()
        expect(screen.getByText("Einstellungen")).toBeTruthy()
        expect(screen.getByText("Live")).toBeTruthy()
    })

    it("initialisiert die BrewScene3D", () => {
        render(<View3D idToken="token" onSwitchDashboard={vi.fn()} />)

        expect(mockScene.init).toHaveBeenCalled()
    })

    it("updated die Szene mit Live-Daten", () => {
        render(<View3D idToken="token" onSwitchDashboard={vi.fn()} />)

        expect(mockScene.updateValues).toHaveBeenCalled()
    })

    it("ruft resize über ResizeObserver auf", () => {
        render(<View3D idToken="token" onSwitchDashboard={vi.fn()} />)

        expect(mockScene.resize).toHaveBeenCalledWith(800, 500)
    })

    it("wechselt zurück zum Dashboard", () => {
        const onSwitchDashboard = vi.fn()

        render(<View3D idToken="token" onSwitchDashboard={onSwitchDashboard} />)

        fireEvent.click(screen.getByText("Dashboard"))

        expect(onSwitchDashboard).toHaveBeenCalled()
    })

    it("setzt Einstellungen in localStorage und wechselt zurück", () => {
        const onSwitchDashboard = vi.fn()

        render(<View3D idToken="token" onSwitchDashboard={onSwitchDashboard} />)

        fireEvent.click(screen.getByText("Einstellungen"))

        expect(localStorage.setItem).toHaveBeenCalledWith(
            "brewvis-nav-tab",
            "einstellungen"
        )
        expect(onSwitchDashboard).toHaveBeenCalled()
    })

    it("zerstört die Szene beim Unmount", () => {
        const { unmount } = render(
            <View3D idToken="token" onSwitchDashboard={vi.fn()} />
        )

        unmount()

        expect(mockScene.destroy).toHaveBeenCalled()
    })
})
