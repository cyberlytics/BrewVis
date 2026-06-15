import os
import json
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

os.environ["AWS_DEFAULT_REGION"] = "eu-central-1"
os.environ["AWS_ACCESS_KEY_ID"] = "test"
os.environ["AWS_SECRET_ACCESS_KEY"] = "test"
os.environ["TABLE_NAME"] = "test-table"

sys.path.append(str(Path(__file__).resolve().parents[1]))

import functions.get_data as get_data

def test_options_request():
    event = {"httpMethod": "OPTIONS"}

    response = get_data.lambda_handler(event, None)

    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    assert response["body"] == ""


def test_get_with_sensor_id():
    mock_table = MagicMock()
    mock_table.query.return_value = {
        "Items": [{"sensorId": "tank1", "value": "20.5"}]
    }

    with patch.object(get_data, "table", mock_table):
        event = {
            "httpMethod": "GET",
            "queryStringParameters": {
                "sensorId": "tank1",
                "hours": "24"
            }
        }

        response = get_data.lambda_handler(event, None)

    assert response["statusCode"] == 200
    assert "tank1" in response["body"]
    mock_table.query.assert_called_once()


def test_get_without_sensor_id():
    mock_table = MagicMock()
    mock_table.scan.return_value = {
        "Items": [
            {"sensorId": "tank1", "value": "20.5"},
            {"sensorId": "tank2", "value": "21.0"}
        ]
    }

    with patch.object(get_data, "table", mock_table):
        event = {
            "httpMethod": "GET",
            "queryStringParameters": {}
        }

        response = get_data.lambda_handler(event, None)

    assert response["statusCode"] == 200
    assert "tank1" in response["body"]
    assert "tank2" in response["body"]
    mock_table.scan.assert_called_once()


def test_dynamodb_error():
    mock_table = MagicMock()
    mock_table.scan.side_effect = Exception("DynamoDB Fehler")

    with patch.object(get_data, "table", mock_table):
        event = {
            "httpMethod": "GET",
            "queryStringParameters": {}
        }

        response = get_data.lambda_handler(event, None)

    assert response["statusCode"] == 500
    assert "DynamoDB Fehler" in response["body"]
