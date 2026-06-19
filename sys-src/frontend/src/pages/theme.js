export const C = {
    bg:          "#f8f9fa",
    surface:     "#ffffff",
    border:      "#e5e7eb",
    borderStrong:"#d1d5db",
    text:        "#111827",
    textMuted:   "#6b7280",
    textFaint:   "#9ca3af",
    teal:        "#0d9488",
    tealLight:   "#f0fdfa",
    tealBorder:  "#99f6e4",
    amber:       "#d97706",
    amberLight:  "#fffbeb",
    red:         "#dc2626",
    redLight:    "#fef2f2",
    indigo:      "#4f46e5",
    purple:      "#9333ea",
    green:       "#16a34a",
    mono:        "'DM Mono', monospace",
    sans:        "'DM Sans', sans-serif",
}

export const TANK_VARS = (n) => [
    { id: `T${n}_IstT`,  label: "Ist-Temp",  color: C.teal,    bool: false },
    { id: `T${n}_SollT`, label: "Soll-Temp", color: "#94a3b8", bool: false },
    { id: `T${n}_AM`,    label: "Auto",      color: C.indigo,  bool: true },
    { id: `T${n}_Ein`,   label: "Ein",       color: C.amber,   bool: true },
    { id: `T${n}_HV`,    label: "Hand",      color: C.purple,  bool: true },
]

export const BK_VARS = [
    { id: "BK_Ist",  label: "Ist-Temp",  color: C.amber,   bool: false },
    { id: "BK_Soll", label: "Soll-Temp", color: "#94a3b8", bool: false },
    { id: "BK_Auto", label: "Auto",      color: C.indigo,  bool: true },
    { id: "BK_Ein",  label: "Ein",       color: C.teal,    bool: true },
]

export const PUMPE_VARS = [
    { id: "P1_Val",   label: "Pumpe 1 (%)",       color: C.indigo, bool: false },
    { id: "CWP_Val",  label: "Kühlwasser (%)",    color: C.purple, bool: false },
    { id: "T_Boiler", label: "Boiler (°C)",        color: C.amber,  bool: false },
    { id: "T_HeatEx", label: "Wärmetauscher (°C)", color: C.teal,   bool: false },
]
