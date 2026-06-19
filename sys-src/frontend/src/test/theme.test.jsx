import { describe, it, expect } from "vitest"
import { C, TANK_VARS, BK_VARS, PUMPE_VARS } from "../pages/theme"

describe("theme", () => {
    it("enthält zentrale Farben und Fonts", () => {
        expect(C.bg).toBe("#f8f9fa")
        expect(C.surface).toBe("#ffffff")
        expect(C.teal).toBe("#0d9488")
        expect(C.red).toBe("#dc2626")
        expect(C.mono).toContain("DM Mono")
        expect(C.sans).toContain("DM Sans")
    })

    it("erstellt Tank-Variablen für Tank 1", () => {
        const vars = TANK_VARS(1)

        expect(vars).toHaveLength(5)
        expect(vars[0].id).toBe("T1_IstT")
        expect(vars[1].id).toBe("T1_SollT")
        expect(vars[2].id).toBe("T1_AM")
        expect(vars[3].id).toBe("T1_Ein")
        expect(vars[4].id).toBe("T1_HV")
    })

    it("markiert Tank-Schaltwerte als bool", () => {
        const vars = TANK_VARS(2)

        expect(vars[0].bool).toBe(false)
        expect(vars[1].bool).toBe(false)
        expect(vars[2].bool).toBe(true)
        expect(vars[3].bool).toBe(true)
        expect(vars[4].bool).toBe(true)
    })

    it("enthält Braukessel-Variablen", () => {
        expect(BK_VARS).toHaveLength(4)
        expect(BK_VARS[0].id).toBe("BK_Ist")
        expect(BK_VARS[1].id).toBe("BK_Soll")
        expect(BK_VARS[2].bool).toBe(true)
    })

    it("enthält Pumpen-Variablen", () => {
        expect(PUMPE_VARS).toHaveLength(4)
        expect(PUMPE_VARS[0].id).toBe("P1_Val")
        expect(PUMPE_VARS[1].id).toBe("CWP_Val")
        expect(PUMPE_VARS[2].id).toBe("T_Boiler")
        expect(PUMPE_VARS[3].id).toBe("T_HeatEx")
    })
})