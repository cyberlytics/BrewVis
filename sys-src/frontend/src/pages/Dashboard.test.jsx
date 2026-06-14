import { describe, it, expect } from "vitest"
import { parseBool, timeAgo } from "./Dashboard"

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