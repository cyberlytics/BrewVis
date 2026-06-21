# SPS Sendetest – verschiedene Konfigurationen

Autor: Sören Mathwig  
Stand: Mai 2026

---

## worum gehts

bevor die SPS fest angebunden wurde, haben wir getestet ob der Endpunkt überhaupt korrekt empfängt. verschiedene Aufrufmethoden durchgespielt, ein paar haben nicht sofort funktioniert.

---

## Test 1 – curl direkt

einfachster Test, erst mal schauen ob die Lambda antwortet:

```bash
curl "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data?token=datenlogging2026&temperatur1=28&druck=1.2"
```

Ergebnis: HTTP 200, Items in DynamoDB angelegt. hat direkt funktioniert nachdem die Proxy-Integration aktiviert war.

---

## Test 2 – Lambda-Konsole mit Test-Event

ohne echten HTTP-Request, direkt in der Lambda-Console testen:

```json
{
  "queryStringParameters": {
    "token": "datenlogging2026",
    "T1_IstT": "5.2",
    "T1_AM": "1",
    "BK_Ist": "68.4"
  }
}
```

Ergebnis: alle drei Items in DynamoDB, gleicher Timestamp. gut um den Lambda-Code isoliert zu testen ohne API Gateway dazwischen.

---

## Test 3 – Browser-Aufruf

URL direkt in den Browser eingegeben. funktioniert genauso wie curl, nur bequemer für schnelle Checks.

```
https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data?token=datenlogging2026&T1_IstT=21.3&T1_SollT=20.0
```

---

## Test 4 – falsche Token

```bash
curl "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data?token=falsch&T1_IstT=21.3"
```

Ergebnis: HTTP 403 wie erwartet. Token-Prüfung funktioniert.

---

## Test 5 – kein Token

```bash
curl "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data?T1_IstT=21.3"
```

HTTP 403, Lambda prüft ob Token-Parameter vorhanden ist und ob er stimmt.

---

## Test 6 – leerer Request (keine Parameter)

```bash
curl "https://7prf7o7kgf.execute-api.eu-central-1.amazonaws.com/prod/data"
```

HTTP 400. kein Query-Parameter überhaupt → früher Abbruch in der Lambda.

---

## Test 7 – SPS-ähnlicher Request mit allen Parametern

simulierter echter SPS-Request mit allen Variablen die die SPS schickt:

```
token=datenlogging2026&B_Aktiv=1&BK_Ein=1&BK_Auto=0&BK_Ist=67.2&BK_Soll=70.0
&T1_IstT=4.8&T1_SollT=5.0&T1_AM=1&T1_Ein=1&T1_HV=0
&T2_IstT=3.1&T2_SollT=3.0&T2_AM=1&T2_Ein=1&T2_HV=0
(... alle 6 Tanks)
```

Ergebnis: ca. 30 Items auf einmal in DynamoDB, alle mit identischem Timestamp. genau so wie es sein soll.

---

## aufgetretene Probleme beim Testen

**queryStringParameters war None**

beim ersten Test mit der Lambda-Konsole hat der Event keine `queryStringParameters` geliefert. lag daran dass ich ein Test-Event ohne diesen Key verwendet hatte. nachdem ich das Test-Event richtig aufgebaut hatte, hat es funktioniert.

das eigentliche Problem war aber dass ohne Proxy-Integration auch echte HTTP-Requests keine Parameter liefern. beides auf einmal rausfinden war verwirrend.

**Float-Fehler**

```
Float types are not supported. Use Decimal types instead.
```

beim ersten Test mit Dezimalzahlen. Lösung: `Decimal(str(wert))` im Lambda-Code. danach nie mehr aufgetaucht.

**Response-Format**

die Lambda gibt bei Erfolg zurück:
```json
{
  "items_written": 3,
  "errors": [],
  "timestamp": "2026-05-15T10:23:44.123Z"
}
```

bei teilweisen Fehlern: HTTP 207 mit Fehlerliste. ist nützlich um zu sehen ob einzelne Parameter Probleme machen ohne dass der ganze Request scheitert.
