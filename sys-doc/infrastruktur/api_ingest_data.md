# API Schnittstelle – Daten reinschreiben (BrewVis-ingestData)

Autor: Sören Mathwig  
Stand: Mai 2026

---

## worum gehts

Die SPS schickt alle paar Sekunden Messwerte per GET-Request an unsere API. Die Lambda-Funktion `BrewVis-ingestData` nimmt die Query-Parameter entgegen und schreibt jeden Sensorwert als eigenen Eintrag in DynamoDB.

Endpunkt sieht so aus:
```
GET /prod/data?token=datenlogging2026&T1_IstT=5.2&T1_AM=1&...
```

Der Token ist fest hardcoded, das ist kein richtiges Auth aber für die SPS reicht das erstmal.

---

## wie das in AWS aufgebaut ist

1. REST-API in API Gateway angelegt, heißt "BrewVis-API"
2. Ressource `/data` erstellt
3. Methode GET → Integration: Lambda `BrewVis-ingestData`
4. **Lambda-Proxy-Integration muss aktiviert sein** (Häkchen setzen!)

ohne Proxy-Integration kommen die Query-Parameter gar nicht erst in der Lambda an, das hat mich ne Weile gekostet (siehe unten bei Problemen)

nach dem Erstellen immer API deployen, sonst ändert sich am echten Endpunkt nichts. Stage heißt "prod".

---

## was die Lambda macht

- prüft ob `token` Parameter stimmt, sonst 403
- wenn keine Parameter da sind → 400
- für jeden Parameter außer `token` wird ein DynamoDB-Item angelegt mit:
  - `sensorId` (z.B. "T1_IstT")
  - `timestamp` (UTC, ISO-Format)
  - `value`
- alle Items aus einem Request kriegen denselben Timestamp weil die ja zur gleichen Messung gehören

IAM-Rolle braucht `dynamodb:PutItem` auf die Tabelle, sonst gibts Access Denied. Hab ich anfangs vergessen und mich erstmal gewundert warum alles 500er zurückgibt.

---

## Probleme die aufgetaucht sind

**Problem 1: Float types are not supported**

DynamoDB will keine Python-Floats. Kommt der Fehler:
```
Float types are not supported. Use Decimal types instead.
```

Lösung: `Decimal(str(wert))` – erst in String umwandeln dann in Decimal. Direkt `Decimal(25.5)` geht nicht weil der float schon ungenau ist.

**Problem 2: queryStringParameters war None**

Die Lambda hat `event['queryStringParameters']` als None zurückgegeben obwohl ich Parameter mitgeschickt hab. Lag daran dass die Proxy-Integration nicht aktiviert war. Ohne die müsste man Mapping-Templates schreiben, das ist umständlich. Einfach Proxy anmachen, dann geht alles.

Nach dem Fix und erneutem Deploy hat's sofort funktioniert:
```
curl "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data?token=datenlogging2026&temperatur1=28&druck=28"
```

**Problem 3: IAM-Berechtigungen vergessen**

Standardrolle von Lambda darf gar nichts. Musste manuell eine Inline-Policy an die Ausführungsrolle hängen:
```json
{
  "Effect": "Allow",
  "Action": "dynamodb:PutItem",
  "Resource": "arn:aws:dynamodb:eu-central-1:ACCOUNT-ID:table/BrewVis-Data"
}
```

---

## testen

In der Lambda-Konsole kann man ein Test-Event anlegen:
```json
{
  "queryStringParameters": {
    "token": "datenlogging2026",
    "temperatur1": "25.5",
    "druck": "1.2"
  }
}
```

dann in DynamoDB schauen ob die Items drin sind. Hat beim ersten Mal nach dem Float-Fix direkt geklappt.

---

## CORS

Die Lambda beantwortet OPTIONS-Requests für den Preflight. Ohne das blockiert der Browser spätere Calls. Ist ein extra Handler drin der bei `httpMethod == 'OPTIONS'` einfach 200 mit den nötigen Headern zurückgibt.

hatte erst Probleme weil die OPTIONS-Methode im API Gateway nicht explizit angelegt war, und dann wurden die Header von API Gateway gefiltert obwohl die Lambda sie richtig gesetzt hat. Lösung: unter OPTIONS → Method Response die drei Headernamen manuell eintragen, dann nochmal deployen.
