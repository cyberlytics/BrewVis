import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"
import App from "../App"

afterEach(() => {
    cleanup()
})

vi.mock("../pages/Login", () => ({
    default: ({ onLoginSuccess }) => (
        <div>
            <p>Login Page</p>
            <button onClick={() => onLoginSuccess("test-token")}>Login</button>
        </div>
    ),
}))

vi.mock("../pages/Dashboard", () => ({
    default: ({ idToken, onLogout, onSwitch3D }) => (
        <div>
            <p>Dashboard Page</p>
            <p>Token: {idToken}</p>
            <button onClick={onLogout}>Logout</button>
            <button onClick={onSwitch3D}>Go 3D</button>
        </div>
    ),
}))

vi.mock("../pages/View3D", () => ({
    default: ({ idToken, onSwitchDashboard }) => (
        <div>
            <p>View3D Page</p>
            <p>Token: {idToken}</p>
            <button onClick={onSwitchDashboard}>Back Dashboard</button>
        </div>
    ),
}))

describe("App", () => {
    it("zeigt zuerst die Login-Seite", () => {
        render(<App />)

        expect(screen.getByText("Login Page")).toBeTruthy()
    })

    it("wechselt nach erfolgreichem Login zum Dashboard", () => {
        render(<App />)

        fireEvent.click(screen.getByText("Login"))

        expect(screen.getByText("Dashboard Page")).toBeTruthy()
        expect(screen.getByText("Token: test-token")).toBeTruthy()
    })

    it("wechselt vom Dashboard zur 3D-Ansicht", () => {
        render(<App />)

        fireEvent.click(screen.getByText("Login"))
        fireEvent.click(screen.getByText("Go 3D"))

        expect(screen.getByText("View3D Page")).toBeTruthy()
        expect(screen.getByText("Token: test-token")).toBeTruthy()
    })

    it("wechselt von der 3D-Ansicht zurück zum Dashboard", () => {
        render(<App />)

        fireEvent.click(screen.getByText("Login"))
        fireEvent.click(screen.getByText("Go 3D"))
        fireEvent.click(screen.getByText("Back Dashboard"))

        expect(screen.getByText("Dashboard Page")).toBeTruthy()
    })

    it("loggt den Nutzer aus und zeigt wieder Login", () => {
        render(<App />)

        fireEvent.click(screen.getByText("Login"))
        fireEvent.click(screen.getByText("Logout"))

        expect(screen.getByText("Login Page")).toBeTruthy()
    })
})