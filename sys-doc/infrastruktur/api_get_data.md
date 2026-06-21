# API Schnittstelle – Daten lesen (BrewVis-getData)

Autor: Sören Mathwig  
Stand: Mai 2026


---

## überblick

zweite Lambda-Funktion, gibt Messwerte aus DynamoDB zurück. Wird vom Frontend aufgerufen um die Charts zu befüllen. Im Gegensatz zur ingest-API ist diese hier mit Cognito abgesichert, also nur für eingeloggte Nutzer.

Endpunkt:
```
GET /prod/data?sensorId=T1_IstT&hours=24
Header: Authorization: <Cognito-IdToken>
```

wenn man `sensorId` weglässt macht die Lambda einen Scan über die ganze Tabelle, das ist langsam und sollte im normalen Betrieb nie passieren (Frontend schickt immer beide Parameter mit).

---

## Aufbau in AWS

in der bestehenden BrewVis-API die Ressource `/data` um eine GET-Methode ergänzt. Integration wieder mit Proxy auf `BrewVis-getData`.

Authorizer draufgelegt damit die API nicht für jeden offen ist. Das läuft über Cognito – der Token aus dem Login kommt als Authorization-Header mit, API Gateway prüft den automatisch.

IAM-Policy für die Lambda (braucht Query und Scan):
```json
{
  "Effect": "Allow",
  "Action": ["dynamodb:Query", "dynamodb:Scan"],
  "Resource": "arn:aws:dynamodb:eu-central-1:ACCOUNT-ID:table/BrewVis-Data"
}
```

---

## Cognito Authorizer einrichten

Das war etwas verwirrend. Im Dropdown "Autorisierungstyp" war bei der GET-Methode nur "AWS IAM" zu sehen, kein Cognito.

Grund: man muss erstmal auf API-Ebene einen Authorizer anlegen bevor man ihn bei einer Methode auswählen kann.

Reihenfolge:
1. API Gateway → BrewVis-API → "Authorizer" in der Navigation
2. Authorizer erstellen → Typ Cognito
   - Name: `BrewVis-Cognito-Auth`
   - Cognito Benutzerpool: unseren Pool auswählen
   - Token-Quelle: `Authorization`
3. dann zur GET-Methode → Methodenanfrage → jetzt ist der Authorizer auswählbar
4. API deployen

danach nimmt die Methode nur noch Requests mit gültigem ID-Token an.

---

## was die Lambda macht

schaut wie viele Stunden zurück der Request gehen soll (`hours`, default 24), berechnet den Startzeitpunkt und macht dann ein DynamoDB Query für den angegebenen Sensor.

wenn `sensorId` fehlt wird gescannt. das hab ich drin gelassen aber eigentlich sollte das nie passieren.

```
start_time = jetzt - hours Stunden (UTC)
→ DynamoDB Query: sensorId = X AND timestamp >= start_time
```

CORS-Header werden in jeder Antwort mitgeschickt, sonst blockiert der Browser.

---

## Probleme

**CORS – "does not have HTTP ok status" (sporadisch)**

nach dem Frontend-Umbau gabs CORS-Fehler die aber nicht immer aufgetreten sind. Beim Laden des Dashboards wurden alle 6 Tanks gleichzeitig abgefragt (Promise.all). Das hat API Gateway offenbar überfordert, manche OPTIONS-Antworten kamen mit 500 zurück woraufhin der Browser alles blockiert hat.

Lösung: die Tanks nacheinander laden statt gleichzeitig. Ist etwas langsammer aber dafür stabil.

**Cognito: Client mit Secret**

beim ersten Versuch hatte der App-Client ein Client-Secret, das geht bei Browser-Apps nicht. Das Secret würde im JS-Code landen und wäre damit öffentlich. Neuen App-Client als SPA anlegen (ohne Secret), dann klappt USER_PASSWORD_AUTH.

Fehlermeldung war:
```
Client is configured with secret but SECRET_HASH was not received
```

da war im Frontend noch die alte Client-ID drin. nach Austausch hat der Login funktioniert.

**NEW_PASSWORD_REQUIRED Challenge**

als Testuser mit vorläufigem Passwort angelegt, hat Cognito nach erfolgreichem Login noch eine Challenge geschickt. Das einfache Login-Skript hat die nicht behandelt → 400.

Fix: User neu anlegen, Haken "vorläufiges Kennwort" weglassen. Dann geht der Login direkt durch.

**httpMethod an verschiedenen Stellen im Event**

je nach API Gateway Version steht `httpMethod` an unterschiedlichen Stellen im Event. Damit die Lambda in beiden Fällen funktioniert:

```python
http_method = (
    event.get('httpMethod') or
    event.get('requestContext', {}).get('http', {}).get('method') or
    event.get('requestContext', {}).get('httpMethod')
)
```

bisschen hässlich aber funktioniert so.

---

## deployen

```bash
zip get_data.zip get_data.py
aws lambda update-function-code \
  --function-name BrewVis-getData \
  --zip-file fileb://get_data.zip
```

oder direkt in der Lambda-Console den Code reinkopieren und Deploy klicken, für kleine Änderungen schneller.
