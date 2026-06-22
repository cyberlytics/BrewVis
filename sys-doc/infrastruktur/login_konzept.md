# Login – Konzept und Funktionsweise

Autor: Pankratz, Lea  
Stand: Juni 2026

---

## Worum geht es?

- Einstiegspunkt in BrewVis
- Anmeldung über Amazon Cognito
- Benutzername und Passwort werden überprüft
- Bei erfolgreichem Login wird ein JWT-Token zurückgegeben
- Das Token wird für weitere API-Aufrufe benötigt

---

## Visuelles Design

- Zentrierte Login-Karte (`#ffffff`)
- Heller Hintergrund (`#f8f9fa`)
- Gleiches Farbschema wie das Dashboard
- BrewVis-Logo im oberen Bereich
- Eingabefelder für Benutzername und Passwort
- Login-Button in Teal (`#0d9488`)
- Fehlermeldungen werden rot angezeigt (`#dc2626`)

Während der Anmeldung:

- Button zeigt "Anmelden..."
- Button wird deaktiviert
- Dadurch werden doppelte Anfragen verhindert

---

## Funktionsweise  
  
```text  
Benutzername und Passwort eingeben  
→ Login-Button drücken  
→ Anfrage an Amazon Cognito  
→ Zugangsdaten werden überprüft
→ IdToken wird zurückgegeben (bei Erfolg)
→ Token wird an App.jsx übergeben  
→ Dashboard wird angezeigt  
→ bei Fehler: Fehlermeldung wird unter dem Formular angezeigt
```  
  
Die Request geht direkt an Cognito, da der App-Client als Public Client ohne Client-Secret eingerichtet ist.
  
---  
  
## Technische Details  
  
- Authentifizierung über Amazon Cognito  
- Region: `eu-central-1`  
- Authentifizierungsart: `USER_PASSWORD_AUTH`  
- Der Request geht direkt vom Frontend an Cognito  
- Es wird kein eigenes Backend für den Login benötigt  
  
```text  
COGNITO_CLIENT_ID: 7fp8dhsikfjdkmj84mg9v893qd  
COGNITO_REGION: eu-central-1  
```  
  
Endpunkt:  
  
```text  
https://cognito-idp.eu-central-1.amazonaws.com/  
```  
  
Header:  
  
```text  
Content-Type: application/x-amz-json-1.1  
```  
  
Target:  
  
```text  
AWSCognitoIdentityProviderService.InitiateAuth  
```  
  
Das IdToken wird bei API-Aufrufen im Authorization-Header mitgeschickt. API Gateway überprüft das Token mit dem Cognito-Authorizer.  
  
---  
  
## Abmelden  
  
- Der Abmelden-Button setzt das Token in `App.jsx` auf `null`  
- Danach wird wieder die Login-Seite angezeigt  
- Es wird kein eigener Cognito-Logout ausgeführt  
- Das Token läuft nach ungefähr einer Stunde ab  
  
---  
  
## Bekannter Fehler  
  
- Beim ersten Login eines neuen Benutzers verlangt Cognito eine Passwortänderung  
- Diese Passwortänderung wird aktuell noch nicht unterstützt  
- Neue Benutzer können sich deshalb noch nicht vollständig anmelden  
- Der Login funktioniert nur mit einem bereits festgelegten Passwort  
  
---  
  
## Relevante Datei  
  
- `sys-src/frontend/src/pages/Login.jsx`  
  
---  
  
## Wichtig  
  
Die Cognito Client-ID muss zu einem öffentlichen Client ohne Client-Secret gehören.  
  
Bei einer falschen Client-ID kann folgender Fehler auftreten:  
  
```text  
Client is configured with secret but SECRET_HASH was not received  
```