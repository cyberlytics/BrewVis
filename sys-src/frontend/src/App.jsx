import { useState } from "react"
import Login from "./pages/Login"
import Dashboard from "./pages/Dashboard"
import View3D from "./pages/View3D"

/*
  App.jsx – Wurzel der Anwendung
  Verwaltet den globalen Zustand: eingeloggt ja/nein, aktive Ansicht.
  Gibt das idToken nach unten weiter, damit Dashboard/View3D damit API-Calls machen können.
*/

export default function App() {
    const [idToken, setIdToken] = useState(null)
    const [view,    setView]    = useState("dashboard")
    //tabKey erhöht sich wenn von 3D-Ansicht zu Dashboard gewechselt wird
    //damit wird Dashboard neu gemountet und liest localStorage-Tab (für "Einstellungen" aus der 3D-Ansicht)
    const [tabKey, setTabKey] = useState(0)

    function handleLogin(token) {
        setIdToken(token)
        setView("dashboard")
    }

    function handleLogout() {
        setIdToken(null)
        setView("dashboard")
    }

    function switchToDashboard() {
        setTabKey(k => k + 1)
        setView("dashboard")
    }

    if (!idToken) {
        return <Login onLoginSuccess={handleLogin} />
    }

    if (view === "3d") {
        return <View3D idToken={idToken} onSwitchDashboard={switchToDashboard} />
    }

    return (
        <Dashboard
            key={tabKey}
            idToken={idToken}
            onLogout={handleLogout}
            onSwitch3D={() => setView("3d")}
        />
    )
}
