import { useState } from "react"
import Login from "./Login"
import Dashboard from "./Dashboard"
import View3D from "./View3D"

export default function App() {
  const [idToken, setIdToken] = useState(null)
  const [view,    setView]    = useState("dashboard")
  //tabKey erhöht sich wenn von 3D-Ansicht zu Dashboard gewechselt wird
  //damit wird Dashboard neu gemountet und liest localStorage-Tab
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
    return (
      <View3D
        idToken={idToken}
        onSwitchDashboard={switchToDashboard}
      />
    )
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
