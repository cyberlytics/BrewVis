# BrewVis – BCN-2026SS-TeamWeiss

IoT-Monitoring-Dashboard für Brauereidaten auf AWS.

## Team

| Name | GitHub |
|---|---|
| Tobias Mödl | @tmoedl |
| Lea Pankratz | @prinzessinLEiA |
| Julia Penelope Horst | @KoeniginPenelope |
| Sören Mathwig | – |

## Architektur

Serverlose AWS-Infrastruktur: React-Frontend (Amplify), Python-Lambda-Funktionen
(API Gateway), Amazon DynamoDB, Amazon Cognito, Amazon SES.

Live: https://www.brewvis.de

## Starten (Frontend lokal)

```bash
cd sys-src/frontend
npm install
npm run dev
# → http://localhost:5173
```

## Tests ausführen

```bash
# Backend
cd sys-src/backend
pip install -r requirements.txt --break-system-packages
pytest --cov=functions tests/

# Frontend
cd sys-src/frontend
npx vitest run --coverage --environment jsdom
```

## Dokumentation

- Fachkonzept: `sys-doc/konzeptpapier/`
- Technischer Report (Architektur): `sys-doc/techrep/`
