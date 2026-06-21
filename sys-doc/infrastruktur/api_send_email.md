# API Schnittstelle – E-Mail Versand (BrewVis-sendEmail)

Autor: Sören Mathwig  
Stand: Juni 2026

---

## worum gehts

dritte Lambda, schickt E-Mails über Amazon SES raus. Gedacht für Alarm-Mails wenn z.B. Temperaturen zu weit abweichen. Erstmal nur als Test-Button im Dashboard umgesetzt, die echte Alarmlogik kommt noch.

Endpunkt:
```
POST /prod/send
Content-Type: application/json

{
  "to": "empfänger@beispiel.de",
  "subject": "Betreff",
  "message": "Nachrichtentext"
}
```

---

## Aufbau

in der bestehenden BrewVis-API neue Ressource `/send` angelegt, POST-Methode drauf, Proxy-Integration auf `BrewVis-sendEmail`. Dann deployen.

SES schickt die Mails, Absender ist `noreply@brewvis.de`. Domain war schon bei SES verifiziert, musste also nichts mehr in DNS machen.

IAM-Rolle der Lambda braucht:
```json
{
  "Effect": "Allow",
  "Action": "ses:SendEmail",
  "Resource": "*"
}
```

(SES ist global, daher `*` als Resource in Ordnung)

---

## Probleme

**CORS bei direkter Lambda Function-URL**

erster Ansatz war die Lambda direkt über eine Function-URL aufzurufen. Hat nicht funktioniert:
```
No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

hab dann die CORS-Einstellung in der Function-URL-Konfiguration aktiviert, hat aber trotzdem nicht zuverlässig geklappt. Die Header kamen manchmal an, manchmal nicht.

Lösung war die Lambda stattdessen über API Gateway anzubinden wie die anderen auch. In der Konsole "CORS aktivieren" geklickt und folgendes gesetzt:
- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: POST,OPTIONS`
- `Access-Control-Allow-Headers: Content-Type,X-API-Key`

danach hat es sofort funktioniert.

**SES Sandbox – nur verifizierte Adressen**

im Sandbox-Modus kann SES nur an verifizierte Empfängeradressen schicken. Beim Test an eine nicht verifizierte Adresse:
```
Email address is not verified. The following identities failed the check...
```

Testadresse in SES unter "Identities" verifiziert (Bestätigungsmail kriegen und Link klicken). Danach ging der Test.

Produktionszugriff bei AWS beantragt, ist inzwischen genehmigt.

**Absenderadresse**

anfangs lief der Test mit `mail@tobiasmoedl.de` als Absender weil die schon verifiziert war. Später auf `noreply@brewvis.de` umgestellt, eine Zeile im Lambda-Code ändern und deployen reicht.

**API-Key Schutz**

eigentlich sollte die /send-Route mit einem API-Key gesichert sein damit nicht jeder beliebig Mails drüber verschicken kann. Für den ersten Test erstmal auskommentiert, muss später wieder rein:

```python
# api_key = event.get('headers', {}).get('x-api-key')
# if api_key != os.environ.get('EMAIL_SECRET'):
#     return {
#         'statusCode': 401,
#         ...
#     }
```

TODO: wieder einkommentieren und EMAIL_SECRET als Lambda-Umgebungsvariable setzen bevor das in Produktion geht.

---

## Frontend-Anbindung

in `Dashboard.jsx` ein Test-Button eingebaut. Die Funktion `sendTestEmail()` schickt einen POST an `/prod/send`. Rückmeldung wird als kurze Toast-Message angezeigt (5 Sekunden dann weg).

Frontend-URL zeigt fest auf:
```
https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/send
```

Empfängeradresse ist im Code noch hartcodiert, soll später aus dem Benutzerprofil kommen.

---

## deployen

```bash
zip send_email.zip send_email.py
aws lambda update-function-code \
  --function-name BrewVis-sendEmail \
  --zip-file fileb://send_email.zip
```

nach Änderungen im Frontend einfach git push, Amplify deployt automatisch.
