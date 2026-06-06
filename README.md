# BrewVis

**BCN-2026SS-TeamWeiss-BrewVis**

A web-based cloud application for 3D visualization and monitoring of brewery data.

**Team:** Julia Penelope Horst, Sören Mathwig, Tobias Mödl, Lea Pankratz  
**Module:** Big Data, Cloud, NoSQL – SoSe 2026  
**Supervisor:** Prof. Christoph Neumann (cyberlytics)

## Architecture

React/Vite frontend → AWS Amplify  
Python Lambda backend → AWS API Gateway → DynamoDB  
Auth: AWS Cognito

## Structure

- `sys-src/frontend/` – React web application
- `sys-src/backend/` – Python Lambda functions
- `sys-src/plc/` – Siemens PLC code (SCL)
- `sys-doc/` – Documentation and reports
