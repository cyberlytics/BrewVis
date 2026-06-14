import { useState } from "react"

const API_URL = "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod"
const TEST_MAIL = "test@brewvis.de"

export default function EmailTest({ idToken }) {
  const [status, setStatus] = useState(null)

  async function sendMail() {
    setStatus("sending")
    const res = await fetch(`${API_URL}/mail`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: idToken },
      body: JSON.stringify({
        to: TEST_MAIL,
        subject: "BrewVis Testmail",
        message: "Das ist eine Testmail von BrewVis.",
      }),
    })
    setStatus(res.ok ? "ok" : "error")
  }

  return (
    <div style={{ padding: 24, fontFamily: "'DM Sans', sans-serif" }}>
      <button onClick={sendMail} disabled={status === "sending"}>
        Testmail senden
      </button>
      {status === "ok"      && <p>Mail gesendet an {TEST_MAIL}</p>}
      {status === "error"   && <p>Fehler beim Senden</p>}
      {status === "sending" && <p>...</p>}
    </div>
  )
}
