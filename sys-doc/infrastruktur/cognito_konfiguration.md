# Cognito – Konfiguration des User Pools

Autor: Pankratz, Lea  
Stand: Mai 2026

---

## Was macht Cognito?

- Verwaltet die Benutzerkonten für BrewVis
- Prüft Benutzername und Passwort
- Gibt nach dem Login ein JWT-Token zurück
- Das Token wird bei API-Aufrufen im `Authorization`-Header mitgeschickt
- API Gateway überprüft das Token automatisch

---

## User-Pool-Einstellungen

- Name: `BrewVis-UserPool`
- Region: `eu-central-1`
- Anmeldung mit Benutzername
- Standard-Passwortrichtlinie

---

## App-Client anlegen

Für das Frontend wird ein eigener App-Client benötigt.

- Typ: `Single-page web application (SPA)`
- Kein `Confidential Client`
- Ein SPA-Client besitzt kein Client-Secret
- Das Secret wäre sonst im JavaScript-Code sichtbar
- Auth-Flow `ALLOW_USER_PASSWORD_AUTH` muss aktiviert sein

Client-ID:

```text
7fp8dhsikfjdkmj84mg9v893qd
```

---

## Benutzer anlegen

Pfad in Cognito:

```text
Cognito → User Pool → Benutzer → Benutzer erstellen
```

Beispiel:

- Benutzername: `admin`
- Permanentes Passwort verwenden
- Kein vorläufiges Passwort auswählen

Bei einem vorläufigen Passwort verlangt Cognito nach dem ersten Login ein neues Passwort. Diese Funktion wird vom aktuellen Login-Formular noch nicht unterstützt.

---

## Probleme

### Client mit Secret

Beim ersten Versuch wurde ein Client mit Client-Secret erstellt.

Fehlermeldung:

```text
Client 64vsck93dlrvil68i8s3cqrqeg is configured with secret but SECRET_HASH was not received
```

Lösung:

- Neuen App-Client als SPA erstellen
- Neue Client-ID im Frontend eintragen

### NEW_PASSWORD_REQUIRED

- Tritt bei einem vorläufigen Passwort auf
- Cognito verlangt dann eine Passwortänderung
- Das aktuelle Login-Formular unterstützt diese Abfrage noch nicht
- Deshalb sollte ein permanentes Passwort verwendet werden

### Authorizer in API Gateway

Der Cognito-Authorizer muss zuerst in API Gateway erstellt werden.

Pfad:

```text
API Gateway → Authorizer → Authorizer erstellen
```

Einstellungen:

- Typ: Cognito
- Passenden User Pool auswählen
- Token-Quelle: `Authorization`
- Authorizer mit der gewünschten API-Methode verbinden

---

## Abhängigkeiten

```text
Cognito User Pool
  └─ App-Client (SPA, kein Secret)
       └─ wird vom Frontend für den Login verwendet

API Gateway
  └─ Cognito-Authorizer
       └─ ist mit dem User Pool verbunden
            └─ prüft den IdToken bei jedem Datenabruf
```
