import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react"
import Login from "../pages/Login"

describe("Login", () => {
    beforeEach(() => {
        global.fetch = vi.fn()
    })

    afterEach(() => {
        cleanup()
        vi.restoreAllMocks()
    })

    it("rendert Login-Seite mit Eingabefeldern und Button", () => {
        render(<Login onLoginSuccess={vi.fn()} />)

        expect(screen.getByText("Brew")).toBeTruthy()
        expect(screen.getByText("Brauerei Monitoring")).toBeTruthy()
        expect(screen.getByPlaceholderText("admin")).toBeTruthy()
        expect(screen.getByPlaceholderText("••••••••")).toBeTruthy()
        expect(screen.getByText("Anmelden")).toBeTruthy()
    })

    it("aktualisiert Benutzername und Passwort", () => {
        render(<Login onLoginSuccess={vi.fn()} />)

        const usernameInput = screen.getByPlaceholderText("admin")
        const passwordInput = screen.getByPlaceholderText("••••••••")

        fireEvent.change(usernameInput, { target: { value: "testuser" } })
        fireEvent.change(passwordInput, { target: { value: "secret" } })

        expect(usernameInput.value).toBe("testuser")
        expect(passwordInput.value).toBe("secret")
    })

    it("ruft onLoginSuccess bei erfolgreichem Login auf", async () => {
        const onLoginSuccess = vi.fn()

        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                AuthenticationResult: {
                    IdToken: "fake-token-123",
                },
            }),
        })

        render(<Login onLoginSuccess={onLoginSuccess} />)

        fireEvent.change(screen.getByPlaceholderText("admin"), {
            target: { value: "admin" },
        })

        fireEvent.change(screen.getByPlaceholderText("••••••••"), {
            target: { value: "password" },
        })

        fireEvent.click(screen.getByText("Anmelden"))

        await waitFor(() => {
            expect(onLoginSuccess).toHaveBeenCalledWith("fake-token-123")
        })
    })

    it("zeigt Fehlermeldung bei falschem Login", async () => {
        fetch.mockResolvedValueOnce({
            ok: false,
            json: async () => ({
                message: "Benutzername oder Passwort falsch",
            }),
        })

        render(<Login onLoginSuccess={vi.fn()} />)

        fireEvent.click(screen.getByText("Anmelden"))

        expect(await screen.findByText("Benutzername oder Passwort falsch")).toBeTruthy()
    })

    it("zeigt Standardfehler, wenn keine Nachricht vorhanden ist", async () => {
        fetch.mockResolvedValueOnce({
            ok: false,
            json: async () => ({}),
        })

        render(<Login onLoginSuccess={vi.fn()} />)

        fireEvent.click(screen.getByText("Anmelden"))

        expect(await screen.findByText("Login fehlgeschlagen.")).toBeTruthy()
    })

    it("zeigt Netzwerkfehler bei fetch-Fehler", async () => {
        fetch.mockRejectedValueOnce(new Error("Server nicht erreichbar"))

        render(<Login onLoginSuccess={vi.fn()} />)

        fireEvent.click(screen.getByText("Anmelden"))

        expect(
            await screen.findByText("Netzwerkfehler: Server nicht erreichbar")
        ).toBeTruthy()
    })

    it("startet Login auch mit Enter-Taste", async () => {
        const onLoginSuccess = vi.fn()

        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                AuthenticationResult: {
                    IdToken: "enter-token",
                },
            }),
        })

        render(<Login onLoginSuccess={onLoginSuccess} />)

        const usernameInput = screen.getByPlaceholderText("admin")

        fireEvent.keyDown(usernameInput, {
            key: "Enter",
            code: "Enter",
            charCode: 13,
        })

        await waitFor(() => {
            expect(onLoginSuccess).toHaveBeenCalledWith("enter-token")
        })
    })

    it("zeigt während des Ladens den Loading-Text", async () => {
        fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                AuthenticationResult: {
                    IdToken: "loading-token",
                },
            }),
        })

        render(<Login onLoginSuccess={vi.fn()} />)

        fireEvent.click(screen.getByText("Anmelden"))

        expect(screen.getByText("Anmelden …")).toBeTruthy()
    })
})