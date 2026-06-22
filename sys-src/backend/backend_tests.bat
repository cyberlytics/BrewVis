@echo off
cd /d "%~dp0"

python -m venv venv
call venv\Scripts\activate.bat
pip install -r requirements.txt
pytest --cov=. --cov-report=term-missing

pause