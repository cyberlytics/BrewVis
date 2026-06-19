import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"
import DetailDrawer from "../pages/HistoryView"

beforeEach(() => {
    global.fetch = vi.fn()

    global.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback
        }

        observe() {
            this.callback([
                {
                    contentRect: {
                        width: 800,
                        height: 400,
                    },
                },
            ])
        }

        unobserve() {}
        disconnect() {}
    }
})

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

const device = {
    id: 1,
    label: "Kühltank 1",
    short: "T1",
    vars: [
        { id: "T1_IstT", label: "Ist-Temp", color: "#000", bool: false },
        { id: "T1_AM", label: "Auto", color: "#111", bool: true },
    ],
}

describe("DetailDrawer", () => {
    it("rendert Detailansicht mit Buttons", () => {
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

    it("zeigt Fehlermeldung bei API-Fehler", async () => {
        fetch.mockResolvedValue({
            ok: false,
            status: 500,
            json: async () => [],
        })

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        await waitFor(() => {
            expect(screen.getByText("Keine Daten für diesen Zeitraum")).toBeTruthy()
        })
    })

    it("rendert Temperatur-Legende", async () => {
        fetch.mockResolvedValue({
            ok: true,
            json: async () => [
                { timestamp: "2026-01-01T10:00:00Z", value: "20" },
                { timestamp: "2026-01-01T11:00:00Z", value: "21" },
            ],
        })

        render(
            <DetailDrawer
                device={device}
                idToken="token"
                onClose={vi.fn()}
            />
        )

        expect(await screen.findByText("Ist-Temp")).toBeTruthy()
    })
})