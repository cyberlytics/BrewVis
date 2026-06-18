import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"

import Dashboard, {
    parseBool,
    timeAgo,
    getTankStatus,
    StatusBadge,
    TankCard,
    SystemCard,
    MultiChart,
    DetailDrawer
} from "../pages/Dashboard"

beforeEach(() => {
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
})

describe("parseBool", () => {
    it("gibt true für 1 zurück", () => {
        expect(parseBool(1)).toBe(true)
    })

    it("gibt true für true zurück", () => {
        expect(parseBool(true)).toBe(true)
    })

    it("gibt false für 0 zurück", () => {
        expect(parseBool(0)).toBe(false)
    })

    it("gibt false für false zurück", () => {
        expect(parseBool(false)).toBe(false)
    })
})

describe("timeAgo", () => {
    it("zeigt Sekunden an", () => {
        const now = Date.now()
        const date = new Date(now - 30000).toISOString()

        expect(timeAgo(date)).toContain("vor")
    })

    it("zeigt Minuten an", () => {
        const now = Date.now()
        const date = new Date(now - 120000).toISOString()

        expect(timeAgo(date)).toContain("min")
    })

    it("zeigt Stunden an", () => {
        const now = Date.now()
        const date = new Date(now - 7200000).toISOString()

        expect(timeAgo(date)).toContain("h")
    })
})

describe("getTankStatus", () => {

    it("liefert alarm bei mehr als 2 Grad Abweichung", () => {
        expect(getTankStatus(25, 20)).toBe("alarm")
    })

    it("liefert warn bei mehr als 0.5 Grad Abweichung", () => {
        expect(getTankStatus(20.8, 20)).toBe("warn")
    })

    it("liefert ok bei kleiner Abweichung", () => {
        expect(getTankStatus(20.2, 20)).toBe("ok")
    })

    it("liefert unknown bei fehlenden Daten", () => {
        expect(getTankStatus(null, 20)).toBe("unknown")
    })
})

describe("TankCard", () => {
    it("zeigt Alarm bei starker Temperaturabweichung", () => {
        render(
            <TankCard
                tank={{
                    id: 1,
                    short: "T1",
                    label: "Kühltank 1",
                    istTemp: 25,
                    sollTemp: 20,
                    autoModus: true,
                    einschalten: false,
                    handVentil: true,
                }}
            />
        )

        expect(screen.getAllByText("Kühltank 1").length).toBeGreaterThan(0)
        expect(screen.getByText("Alarm")).toBeTruthy()
        expect(screen.getByText("25.0")).toBeTruthy()
    })

    it("zeigt Platzhalter bei fehlenden Temperaturen", () => {
        render(
            <TankCard
                tank={{
                    id: 2,
                    short: "T2",
                    label: "Kühltank 2",
                    istTemp: null,
                    sollTemp: null,
                    autoModus: false,
                    einschalten: false,
                    handVentil: false,
                }}
            />
        )

        expect(screen.getByText("Kühltank 2")).toBeTruthy()
        expect(screen.getAllByText("—").length).toBeGreaterThan(0)
    })
})

describe("SystemCard", () => {
    it("zeigt Systemwerte an", () => {
        render(
            <SystemCard
                title="Braukessel"
                short="BK"
                rows={[
                    { label: "Ist-Temp", value: "20.0 °C" },
                    { label: "Soll-Temp", value: "21.0 °C" },
                ]}
            />
        )

        expect(screen.getByText("Braukessel")).toBeTruthy()
        expect(screen.getByText("20.0 °C")).toBeTruthy()
    })
})

describe("StatusBadge", () => {
    it("zeigt Alarm korrekt an", () => {
        render(<StatusBadge status="alarm" />)
        expect(screen.getByText("Alarm")).toBeTruthy()
    })

    it("zeigt Warnung korrekt an", () => {
        render(<StatusBadge status="warn" />)
        expect(screen.getByText("Warnung")).toBeTruthy()
    })

    it("zeigt OK korrekt an", () => {
        render(<StatusBadge status="ok" />)
        expect(screen.getByText("OK")).toBeTruthy()
    })

    it("zeigt Unbekannt korrekt an", () => {
        render(<StatusBadge status="unknown" />)
        expect(screen.getByText("Unbekannt")).toBeTruthy()
    })
})

describe("TankCard erweitert", () => {
    it("zeigt Warnung nicht als Alarm-Badge an", () => {
        render(
            <TankCard
                tank={{
                    id: 1,
                    short: "T1",
                    label: "Kühltank 1",
                    istTemp: 20.8,
                    sollTemp: 20,
                    autoModus: true,
                    einschalten: true,
                    handVentil: false,
                }}
            />
        )

        expect(screen.getAllByText("Kühltank 1").length).toBeGreaterThan(0)
        expect(screen.queryByText("Alarm")).toBeNull()
        expect(screen.getByText("20.8")).toBeTruthy()
    })

    it("zeigt positive Differenz mit Pluszeichen", () => {
        render(
            <TankCard
                tank={{
                    id: 1,
                    short: "T1",
                    label: "Kühltank 1",
                    istTemp: 22,
                    sollTemp: 20,
                    autoModus: true,
                    einschalten: true,
                    handVentil: false,
                }}
            />
        )

        expect(screen.getByText("+2.0°")).toBeTruthy()
    })

    it("zeigt negative Differenz ohne Pluszeichen", () => {
        render(
            <TankCard
                tank={{
                    id: 1,
                    short: "T1",
                    label: "Kühltank 1",
                    istTemp: 18,
                    sollTemp: 20,
                    autoModus: true,
                    einschalten: true,
                    handVentil: false,
                }}
            />
        )

        expect(screen.getByText("-2.0°")).toBeTruthy()
    })

    it("zeigt Custom Label an", () => {
        render(
            <TankCard
                tank={{
                    id: 1,
                    short: "T1",
                    label: "Kühltank 1",
                    customLabel: "Märzen",
                    istTemp: 20,
                    sollTemp: 20,
                    autoModus: true,
                    einschalten: true,
                    handVentil: false,
                }}
            />
        )

        expect(screen.getByText("Märzen")).toBeTruthy()
    })

    it("ruft onClick beim Klicken auf", () => {
        const handleClick = vi.fn()

        const tank = {
            id: 1,
            short: "T1",
            label: "Kühltank 1",
            istTemp: 20,
            sollTemp: 20,
            autoModus: true,
            einschalten: true,
            handVentil: false,
        }

        render(<TankCard tank={tank} onClick={handleClick} />)

        fireEvent.click(screen.getByText("Kühltank 1"))

        expect(handleClick).toHaveBeenCalledWith(tank)
    })
})

describe("MultiChart", () => {
    it("zeigt Hinweis bei fehlenden Temperaturdaten", () => {
        render(<MultiChart seriesData={[]} />)

        expect(
            screen.getByText("Keine Temperaturdaten für diesen Zeitraum")
        ).toBeTruthy()
    })

    it("rendert ein SVG bei vorhandenen Temperaturdaten", () => {
        const { container } = render(
            <MultiChart
                seriesData={[
                    {
                        id: "T1_IstT",
                        label: "Ist-Temp",
                        color: "#000",
                        bool: false,
                        points: [
                            { timestamp: "2026-01-01T10:00:00Z", value: 20 },
                            { timestamp: "2026-01-01T11:00:00Z", value: 21 },
                        ],
                    },
                ]}
            />
        )

        expect(container.querySelector("svg")).toBeTruthy()
        expect(container.querySelector("polyline")).toBeTruthy()
    })
})

describe("Dashboard", () => {
    it("zeigt Grundlayout ohne Settings zu testen", async () => {
        fetch.mockResolvedValue({
            ok: false,
            json: async () => [],
        })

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
        fetch.mockResolvedValue({
            ok: false,
            json: async () => [],
        })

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
})

describe("MultiChart erweitert", () => {
    it("rendert Datums-Ticks bei Zeitraum über 4 Stunden", () => {
        const { container } = render(
            <MultiChart
                seriesData={[
                    {
                        id: "T1_IstT",
                        label: "Ist-Temp",
                        color: "#000",
                        bool: false,
                        points: [
                            { timestamp: "2026-01-01T10:00:00Z", value: 20 },
                            { timestamp: "2026-01-01T20:00:00Z", value: 22 },
                        ],
                    },
                ]}
            />
        )

        expect(container.querySelector("svg")).toBeTruthy()
        expect(container.querySelector("polyline")).toBeTruthy()
    })
})

describe("DetailDrawer", () => {
    const device = {
        id: 1,
        label: "Kühltank 1",
        short: "T1",
        vars: [
            { id: "T1_IstT", label: "Ist-Temp", color: "#000", bool: false },
            { id: "T1_AM", label: "Auto", color: "#111", bool: true },
        ],
    }

    it("rendert Detailansicht mit Zeitbereich-Buttons", () => {
        fetch.mockResolvedValue({
            ok: true,
            json: async () => [],
        })

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        expect(screen.getByText("Verlauf")).toBeTruthy()
        expect(screen.getByText("Kühltank 1")).toBeTruthy()
        expect(screen.getByText("1h")).toBeTruthy()
        expect(screen.getByText("6h")).toBeTruthy()
        expect(screen.getByText("24h")).toBeTruthy()
        expect(screen.getByText("7d")).toBeTruthy()
        expect(screen.getByText("Zeitraum")).toBeTruthy()
    })

    it("schließt beim Klick auf X", () => {
        fetch.mockResolvedValue({
            ok: true,
            json: async () => [],
        })

        const onClose = vi.fn()

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={onClose}
            />
        )

        fireEvent.click(screen.getByText("✕"))

        expect(onClose).toHaveBeenCalled()
    })

    it("zeigt Custom-Zeitraum Eingaben", () => {
        fetch.mockResolvedValue({
            ok: true,
            json: async () => [],
        })

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        fireEvent.click(screen.getByText("Zeitraum"))

        expect(screen.getByText("Laden")).toBeTruthy()
    })

    it("lädt Daten für Custom-Zeitraum", async () => {
        fetch.mockResolvedValue({
            ok: true,
            json: async () => [
                { timestamp: "2026-01-01T10:00:00Z", value: "20" },
                { timestamp: "2026-01-01T11:00:00Z", value: "21" },
            ],
        })

        const { container } = render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        fireEvent.click(screen.getByText("Zeitraum"))

        const inputs = container.querySelectorAll('input[type="datetime-local"]')

        fireEvent.change(inputs[0], {
            target: { value: "2026-01-01T10:00" },
        })

        fireEvent.change(inputs[1], {
            target: { value: "2026-01-01T12:00" },
        })

        fireEvent.click(screen.getByText("Laden"))

        await waitFor(() => {
            expect(fetch).toHaveBeenCalled()
        })
    })

    it("rendert BoolTracks bei booleschen Daten", async () => {
        fetch.mockImplementation((url) => {
            const sensorId = new URL(url).searchParams.get("sensorId")

            const data = {
                T1_IstT: [
                    { timestamp: "2026-01-01T10:00:00Z", value: "20" },
                    { timestamp: "2026-01-01T11:00:00Z", value: "21" },
                ],
                T1_AM: [
                    { timestamp: "2026-01-01T10:00:00Z", value: "1" },
                    { timestamp: "2026-01-01T11:00:00Z", value: "0" },
                ],
            }

            return Promise.resolve({
                ok: true,
                json: async () => data[sensorId] || [],
            })
        })

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        await waitFor(() => {
            expect(screen.getByText("Schaltzustände")).toBeTruthy()
        })

        expect(screen.getByText("Auto")).toBeTruthy()
    })
})

describe("Dashboard LiveData", () => {
    function mockFetchLiveData() {
        fetch.mockImplementation((url) => {
            const sensorId = new URL(url).searchParams.get("sensorId")

            if (sensorId === "bvsettings") {
                return Promise.resolve({
                    ok: false,
                    json: async () => [],
                })
            }

            const values = {
                T1_IstT: "25",
                T1_SollT: "20",
                T1_AM: "1",
                T1_Ein: "1",
                T1_HV: "0",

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

    it("zeigt Live-Status bei aktuellem Zeitstempel", async () => {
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

    it("zeigt Alarmzähler bei abweichendem eingeschaltetem Tank", async () => {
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

    it("öffnet DetailDrawer beim Klick auf Tank", async () => {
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

    // it("loggt Fehler, wenn LiveData fehlschlägt", async () => {
    //     fetch.mockImplementation((url) => {
    //         const sensorId = new URL(url).searchParams.get("sensorId")
    //
    //         if (sensorId === "bvsettings") {
    //             return Promise.resolve({
    //                 ok: false,
    //                 json: async () => [],
    //             })
    //         }
    //
    //         return Promise.reject(new Error("API kaputt"))
    //     })
    //
    //     const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    //
    //     render(
    //         <Dashboard
    //             idToken="token"
    //             onLogout={vi.fn()}
    //             onSwitch3D={vi.fn()}
    //         />
    //     )
    //
    //     await waitFor(() => {
    //         expect(errorSpy).toHaveBeenCalled()
    //     })
    // })
})

