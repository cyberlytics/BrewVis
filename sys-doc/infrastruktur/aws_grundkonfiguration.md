# AWS Grundkonfiguration

Autor: Tobias Mödl
Stand: 21.06.2026

---

## Region und Account

Region: `eu-central-1` (Frankfurt). Gewählt wegen niedriger Latenz für unseren Standort. alle Ressourcen in derselben Region, damit die Kommunikation zwischen Lambda, DynamoDB und API Gateway ohne Cross-Region-Kosten und ohne Latenznachteile läuft.

Account: privates AWS-Konto von mir. die anderen Teammitglieder kriegen Zugriff über IAM-Benutzer.

Benennungsschema für alle Ressourcen: Prefix `BrewVis-` damit alles auf einen Blick zusammengehört (BrewVis-Data, BrewVis-ingestData, BrewVis-getData usw.).

---

## IAM – Benutzer für das Team

damit nicht jeder mit Root-Zugangsdaten arbeitet, wurden IAM-Benutzer angelegt.

IAM → Benutzer → "Benutzer erstellen"

Berechtigungen: erst mal `AdministratorAccess` für alle Teammitglieder weil wir in der Entwicklung flexibel sein müssen. für Produktion würde man das einschränken.

**Root-Account** sollte man nicht für den Alltag verwenden. MFA ist am Root-Account aktiviert.


---

## IAM-Rollen für Lambda

jede Lambda-Funktion läuft unter einer eigenen Ausführungsrolle. AWS erstellt automatisch eine Basisrolle wenn man eine neue Lambda anlegt, aber die hat keine Rechte auf andere Services.

Berechtigungen müssen manuell per Inline-Policy hinzugefügt werden:
- `BrewVis-ingestData` braucht `dynamodb:PutItem`
- `BrewVis-getData` braucht `dynamodb:Query` und `dynamodb:Scan`
- `BrewVis-sendEmail` braucht `ses:SendEmail`

Weg in der Console: IAM → Rollen → die Rolle der Lambda suchen (heißt z.B. `BrewVis-ingestData-role-xyz`) → "Inline-Richtlinien" → hinzufügen → JSON direkt eingeben.

das vergisst man am Anfang gerne. Symptom ist dann immer ein 500er oder "Access Denied" in den CloudWatch-Logs.

---

## CloudWatch Logs

jede Lambda schreibt automatisch Logs nach CloudWatch. nützlich für die Fehlersuche.

CloudWatch → Log groups → `/aws/lambda/BrewVis-ingestData` (oder getData, sendEmail)

dort sind alle print()-Ausgaben aus dem Lambda-Code und Fehlermeldungen zu sehen. wenn man nicht weiß warum eine Lambda 500 zurückgibt: hier nachschauen.

---

## Free Tier

das Projekt läuft auf einem AWS-Account der noch Free Tier hat. Free-Tier-Grenzen die für uns relevant sind:

- Lambda: 1 Mio. Requests/Monat kostenlos
- API Gateway: 1 Mio. API-Calls/Monat kostenlos (erstes Jahr)
- DynamoDB: 25 GB Speicher + 200 Mio. Requests/Monat kostenlos (dauerhaft)
- SES: 62.000 Mails/Monat kostenlos wenn aus einer EC2-Instanz oder Lambda heraus

aktuelle Kosten: ca. 3-8 $ pro Monat je nach Nutzung.
