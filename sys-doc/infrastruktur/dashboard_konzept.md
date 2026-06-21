# Dashboard – Konzept und Funktionsweise

Autor: Julia Penelope Horst  
Stand: Juni 2026

---

## Überblick

Das Dashboard ist die Hauptansicht von BrewVis nach dem Login. Es zeigt Echtzeit-Temperaturen und Zustände der Kühltanks, des Braupkessels und der Pumpen. Daten werden alle 15 Sekunden automatisch aktualisiert.

---

## Visuelles Design

Heller Hintergrund (`#f8f9fa`), weiße Karten (`#ffffff`). Bewusst minimalistisch gehalten, damit die Temperaturwerte im Vordergrund stehen und nicht das Layout.

Schriftarten: DM Sans für Text, DM Mono für Zahlenwerte und Badges – über Google Fonts eingebunden.

Farbcodierung der Temperaturen:
- grün: Abweichung ≤ 0.5°C vom Sollwert
- gelb: Abweichung 0.5–2°C
- rot: Abweichung > 2°C (Alarm)

---

## Aufbau der Seite

**Statusbar**

dauerhaft sichtbar. enthält:
- BrewVis-Logo
- grüner Punkt wenn letzter Datenpunkt < 30 Sekunden alt ("Live")
- Zeitstempel des letzten Datenpunkts in Kurzform ("vor 8s", "vor 2min", etc.)
- Anzahl aktiver Alarme
- Buttons: Dashboard / 3D-Ansicht / Abmelden
- Test-Button für E-Mail

**Tank-Karten (6 Stück)**

Jede Karte zeigt für einen Kühltank:
- Aktuellen Ist-Temperaturwert
- Soll-Temperatur
- Status-Badges: Auto-Modus, Ein/Aus, Handventil
- Farbrahmen je nach Abweichung

Klick auf eine Karte öffnet den Verlaufs-Drawer.

**Braukessel-Karte**

Gleicher Aufbau wie Tank-Karten, nur eine Karte.

**Pumpen-Karte**

Zeigt: Pumpe 1 (%), Kühlwasser (%), Boiler-Temperatur, Wärmetauscher-Temperatur. Keine Soll-Wert-Abweichung hier, nur rohe Werte.

---

## Verlaufs-Drawer

Öffnet sich von unten wenn man auf eine Karte klickt. Zeigt alle Variablen des gewählten Geräts als überlagerte Kurven in einem SVG-Diagramm.

Zeitraum-Optionen: 1h, 6h, 24h, 7d, oder manueller Zeitraum über zwei Datumsfelder.

Das Diagramm ist reines SVG ohne externe Bibliothek. Temperaturen als Linie mit halbtransparenter Fläche darunter, Bool-Werte (0/1) als farbige Balkenspuren unterhalb der Temperaturachse.

---

## Datenfluss

```
Dashboard lädt → für jeden Sensor API-Call GET /prod/data?sensorId=...&hours=1
→ Neuester Wert wird aus den zurückgegebenen Items extrahiert
→ Karte anzeigen

alle 15 Sekunden wiederholen (setInterval)

Klick auf Karte → API-Call für den gewählten Zeitraum
→ alle Variablen des Geräts laden
→ SVG-Diagramm rendern
```

Wichtig: die Sensoren werden nicht dynamisch geladen, sondern sind fest im Frontend definiert (statische Liste). Ein dynamischer DynamoDB-Scan hat Timeouts verursacht bei der Datenmenge die wir inzwischen haben.

---

## Einstellungen

Über ein Zahnrad-Icon erreichbar. Man kann konfigurieren:
- Warn- und Alarm-Schwellen für Tanks und Braukessel
- E-Mail-Adresse für Alarmbenachrichtigungen
- Anzeigenamen für die einzelnen Tanks

Einstellungen werden im localStorage gespeichert, bleiben also nach Neu-laden erhalten.

---

## Relevante Dateien

- `sys-src/frontend/src/pages/Dashboard.jsx` – Hauptkomponente
- `sys-src/frontend/src/pages/App.jsx` – Token-Verwaltung, Routing zwischen Dashboard und 3D
- `sys-src/frontend/src/pages/Settings.jsx` - Einstellungsseite für Warnschwellen, E-Mail-Adresse und Tanknamen
- `sys-src/frontend/src/pages/HistoryView.jsx` - Verlaufsansicht mit Zeitraum-Auswahl und SVG-Diagramm
- `sys-src/frontend/src/pages/useBrewData.js` - Lädt und aktualisiert die aktuellen Sensordaten über die API
- `sys-src/frontend/src/pages/theme.js` - Enthält gemeinsame Farben, Schriftarten und Designwerte
- `sys-src/frontend/src/pages/util.js` - Hilfsfunktionen zur Umwandlung, Formatierung und Verarbeitung von Daten
- `sys-src/frontend/src/pages/config.js` - Enthält die zentrale URL der BrewVis-API