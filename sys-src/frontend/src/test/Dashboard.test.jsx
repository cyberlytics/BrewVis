import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"
import Dashboard from "../pages/Dashboard"

vi.mock("../pages/Settings", async () => {
    return {
        default: ({ onLogout }) => (
            <div>
                <h2>Einstellungen Mock</h2>
                <button onClick={onLogout}>Logout Mock</button>
            </div>
        ),
        SETTINGS_DEFAULTS: {
            tankWarnDelta: 2,
            tankLabels: {},
        },
        loadGlobalSettings: vi.fn(async () => ({
            tankWarnDelta: 2,
            tankLabels: { 1: "Märzen" },
        })),
    }
})

vi.mock("../pages/HistoryView", () => ({
    default: ({ device, onClose }) => (
        <div>
            <h2>Verlauf</h2>
            <p>{device.label}</p>
            <button onClick={onClose}>Schließen</button>
        </div>
    ),
}))

beforeEach(() => {
    vi.useFakeTimers()

    global.fetch = vi.fn()

    Object.defineProperty(window, "localStorage", {
        value: {
            getItem: vi.fn(() => null),
            setItem: vi.fn(),
            removeItem: vi.fn(),
            clear: vi.fn(),
        },
        writable: true,
    })
})

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
})

function mockFetchLiveData() {
    fetch.mockImplementation((url) => {
        const sensorId = new URL(url).searchParams.get("sensorId")

        const values = {
            T1_IstT: "25",
            T1_SollT: "20",
            T1_AM: "1",
            T1_Ein: "1",
            T1_HV: "0",

            T2_IstT: "20",
            T2_SollT: "20",
            T2_AM: "0",
            T2_Ein: "0",
            T2_HV: "0",

            BK_Ist: "65",
            BK_Soll: "68",
            BK_Auto: "1",
            BK_Ein: "1",
            BK_A_H: "1",

            P1_Run: "1",
            P1_Val: "80",
            CWP_Run: "1",
            CWP_Val: "60",
            T_Boiler: "70",
            T_HeatEx: "45",
        }

        return Promise.resolve({
            ok: true,
            json: async () => {
                if (!values[sensorId]) return []

                return [
                    {
                        timestamp: new Date().toISOString(),
                        value: values[sensorId],
                    },
                ]
            },
        })
    })
}

describe("Dashboard", () => {
    it("zeigt Grundlayout", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        expect(screen.getByText("Brew")).toBeTruthy()
        expect(screen.getByText("Vis")).toBeTruthy()
        expect(screen.getByText("Dashboard")).toBeTruthy()
        expect(screen.getByText("3D-Ansicht")).toBeTruthy()
        expect(screen.getByText("Einstellungen")).toBeTruthy()
        expect(screen.getByText("Kühltanks · Klicken für Verlauf")).toBeTruthy()
        expect(screen.getByText("Systeme")).toBeTruthy()
    })

    it("ruft onSwitch3D beim Klick auf 3D-Ansicht auf", () => {
        mockFetchLiveData()
        const onSwitch3D = vi.fn()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={onSwitch3D}
            />
        )

        fireEvent.click(screen.getByText("3D-Ansicht"))

        expect(onSwitch3D).toHaveBeenCalled()
    })

    it("lädt Live-Daten und zeigt Tanks, Braukessel und Pumpe", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        expect(await screen.findByText("Kühltank 1")).toBeTruthy()
        expect(await screen.findByText("Braukessel")).toBeTruthy()
        expect(await screen.findByText("Pumpe & Kühlwasser")).toBeTruthy()

        expect(screen.getByText("25.0")).toBeTruthy()
        expect(screen.getByText("65.0")).toBeTruthy()
        expect(screen.getByText("Pumpe 1")).toBeTruthy()
        expect(screen.getByText("Kühlwasser")).toBeTruthy()
    })

    it("zeigt Live-Status", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        expect(await screen.findByText("Live")).toBeTruthy()
    })

    it("zeigt Alarmzähler bei Temperaturabweichung", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        expect(await screen.findByText("1 Alarm")).toBeTruthy()
    })

    it("öffnet den Verlauf beim Klick auf einen Tank", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        fireEvent.click(await screen.findByText("Kühltank 1"))

        expect(await screen.findByText("Verlauf")).toBeTruthy()
    })

    it("zeigt Einstellungen beim Klick auf Einstellungen", async () => {
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        fireEvent.click(screen.getByText("Einstellungen"))

        expect(await screen.findByText("Einstellungen Mock")).toBeTruthy()
    })

    it("liest Navigation aus localStorage", async () => {
        window.localStorage.getItem.mockReturnValue("einstellungen")
        mockFetchLiveData()

        render(
            <Dashboard
                idToken="token"
                onLogout={vi.fn()}
                onSwitch3D={vi.fn()}
            />
        )

        expect(await screen.findByText("Einstellungen Mock")).toBeTruthy()
        expect(window.localStorage.removeItem).toHaveBeenCalledWith("brewvis-nav-tab")
    })
})