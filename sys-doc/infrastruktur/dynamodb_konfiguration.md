# DynamoDB – Tabelle BrewVis-Data

Autor: Tobias Mödl
Stand: 21.06.2026

---

## was die Tabelle macht

speichert alle Sensordaten die von der SPS reinkommen. jeder Messwert ist ein eigener Eintrag, mit Sensor-ID, Zeitstempel und Wert. so kann man später gezielt nach einem Sensor abfragen und einen Zeitraum eingrenzen.

---

## Tabellenstruktur

Name: `BrewVis-Data`

| Schlüssel | Typ | Rolle |
|---|---|---|
| `sensorId` | String | Partition Key |
| `timestamp` | String | Sort Key |

dazu kommt das Attribut `value` (entweder Decimal oder String je nach Sensortyp).

Kapazitätsmodus: On-Demand – skaliert automatisch, kostet nur was tatsächlich gelesen/geschrieben wird. für unsere Datenmenge günstiger als provisioned.

---

## Erstellung in der Console

DynamoDB → "Tabelle erstellen"
- Tabellenname: `BrewVis-Data`
- Partitionsschlüssel: `sensorId` (String)
- Sortierschlüssel: `timestamp` (String)
- Kapazitätsmodus: On-Demand
- alles andere auf Standard lassen


---

## warum sensorId + timestamp als Schlüssel

jede Sensor-ID bildet eine eigene Partition. innerhalb der Partition sind die Einträge nach timestamp sortiert. das erlaubt effiziente Abfragen wie "alle Werte von T1_IstT der letzten 24 Stunden" ohne einen Scan über die gesamte Tabelle.

ein reiner Scan würde bei unserer Datenmenge (ca. 80.000 Einträge pro Tag) mehrere Sekunden brauchen und das Lambda-Timeout reißen. das ist auch tatsächlich passiert.

---

## IAM-Berechtigungen

die Lambda-Funktionen brauchen explizit Rechte für die Tabelle. die Standardrolle darf nichts.

für `BrewVis-ingestData` (schreiben):
```json
{
  "Effect": "Allow",
  "Action": "dynamodb:PutItem",
  "Resource": "arn:aws:dynamodb:eu-central-1:ACCOUNT-ID:table/BrewVis-Data"
}
```

für `BrewVis-getData` (lesen):
```json
{
  "Effect": "Allow",
  "Action": ["dynamodb:Query", "dynamodb:Scan"],
  "Resource": "arn:aws:dynamodb:eu-central-1:ACCOUNT-ID:table/BrewVis-Data"
}
```

Inline-Policy an die jeweilige Lambda-Ausführungsrolle hängen: IAM → Rollen → Rolle der Lambda suchen → "Inline-Richtlinien" → hinzufügen.

---

## Hinweis zu Float vs. Decimal

DynamoDB akzeptiert keine Python-Floats. Werte müssen als `Decimal` gespeichert werden. im Lambda-Code läuft das über `Decimal(str(wert))`. direkt `Decimal(25.5)` zu schreiben funktionirt nicht weil der Float schon ungenau ist bevor er in Decimal umgewandelt wird.
