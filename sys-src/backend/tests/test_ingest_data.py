import json
import importlib.util
from pathlib import Path
from unittest.mock import MagicMock
from decimal import Decimal


INGEST_PATH = Path(__file__).resolve().parents[1] / "functions" / "ingest_data.py"

spec = importlib.util.spec_from_file_location("ingest_data", INGEST_PATH)
ingest_data = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest_data)


def setup_function():
    ingest_data.table = MagicMock()


def test_no_query_parameters():
    event = {}

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert body["message"] == "No query parameters received."


def test_invalid_token():
    event = {
        "queryStringParameters": {
            "token": "falsch",
            "T1_IstT": "20.5"
        }
    }

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 403
    assert body["message"] == "Invalid token"


def test_valid_token_writes_numeric_sensor_value():
    event = {
        "queryStringParameters": {
            "token": "datenlogging2026",
            "T1_IstT": "20.5"
        }
    }

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert body["items_written"] == 1
    assert body["errors"] == []

    ingest_data.table.put_item.assert_called_once()
    item = ingest_data.table.put_item.call_args.kwargs["Item"]

    assert item["sensorId"] == "T1_IstT"
    assert item["value"] == Decimal("20.5")
    assert "timestamp" in item


def test_valid_token_writes_text_sensor_value():
    event = {
        "queryStringParameters": {
            "token": "datenlogging2026",
            "Status": "aktiv"
        }
    }

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert body["items_written"] == 1

    item = ingest_data.table.put_item.call_args.kwargs["Item"]

    assert item["sensorId"] == "Status"
    assert item["value"] == "aktiv"


def test_multi_value_query_parameters_are_used():
    event = {
        "multiValueQueryStringParameters": {
            "token": "datenlogging2026",
            "T2_IstT": "18.0"
        }
    }

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert body["items_written"] == 1


def test_put_item_error_returns_207():
    ingest_data.table.put_item.side_effect = Exception("DynamoDB kaputt")

    event = {
        "queryStringParameters": {
            "token": "datenlogging2026",
            "T1_IstT": "20.5"
        }
    }

    response = ingest_data.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 207
    assert body["items_written"] == 0
    assert len(body["errors"]) == 1
    assert "T1_IstT" in body["errors"][0]