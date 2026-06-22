# BrewVis – BCN-2026SS-TeamWeiss

IoT-Monitoring-Dashboard für Brauereidaten auf AWS.

Live: **https://www.brewvis.de** · Demo-Login: `admin` / `BrewVis2026!`

## Team

| Name                 | GitHub             |
|----------------------|--------------------|
| Tobias Mödl          | @tmoedl            |
| Lea Pankratz         | @prinzessinLEiA    |
| Julia Penelope Horst | @KoeniginPenelope  |
| Sören Mathwig        | @SoerenMat         |

## Architektur

Serverlose AWS-Infrastruktur ohne eigene Server:

- **Frontend:** React + Vite, 3D-Ansicht via Three.js – gehostet auf AWS Amplify ([www.brewvis.de](https://www.brewvis.de))
- **Authentifizierung:** Amazon Cognito (SPA Public Client)
- **API:** AWS API Gateway + Python-Lambda-Funktionen (`ingest_data`, `get_data`, `send_email`)
- **Datenbank:** Amazon DynamoDB
- **E-Mail:** Amazon SES (`noreply@brewvis.de`)
- **Dateneingabe:** Siemens SPS sendet alle 30 Sekunden Messwerte per HTTPS an die API

## Starten (Frontend lokal)

```bash
cd sys-src/frontend
npm install
npm run dev
# → http://localhost:5173
```

## Tests ausführen

```bash
#Tests für Unix
# Backend 
cd sys-src/backend

Nur beim ersten mal: 
chmod +x backend_tests.sh 
./backend_tests.sh

Danach nur noch :
./backend_tests.sh

# Frontend
cd sys-src/frontend

Nur beim ersten mal: 
chmod +x frontend_tests.sh
./frontend_tests.sh

Danach nur noch :
./frontend_tests.sh

#Tests für Windows
# Backend 
cd sys-src/backend
./backend_tests.bat

# Frontend
cd sys-src/frontend
./frontend_tests.bat

```

## Dokumentation

- Fachkonzept: `sys-doc/konzeptpapier/`
- Technischer Report (Architektur & Implementierung): `sys-doc/techrep/`
- Infrastruktur-Notizen (DNS, Amplify, SES-Setup): `sys-doc/infrastruktur/`
