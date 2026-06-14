import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import {
    parseBool,
    timeAgo,
    getTankStatus,
    StatusBadge,
    TankCard,
    SystemCard
} from "../pages/Dashboard"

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

        expect(screen.getByText("Kühltank 1")).toBeTruthy()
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