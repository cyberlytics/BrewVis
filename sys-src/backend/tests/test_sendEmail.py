import json
import importlib.util
from pathlib import Path
from unittest.mock import patch
from botocore.exceptions import ClientError

SEND_EMAIL_PATH = Path(__file__).resolve().parents[1] / "functions" / "sendEmail.py"


spec = importlib.util.spec_from_file_location("sendEmail", SEND_EMAIL_PATH)
sendEmail = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sendEmail)

def test_options_request():
    event = {"httpMethod": "OPTIONS"}

    response = sendEmail.lambda_handler(event, None)

    assert response["statusCode"] == 200
    assert response["body"] == ""
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"


def test_invalid_json():
    event = {
        "httpMethod": "POST",
        "body": "{invalid json"
    }

    response = sendEmail.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert body["error"] == "ungültiges JSON"


def test_missing_to_email():
    event = {
        "httpMethod": "POST",
        "body": json.dumps({
            "message": "Testnachricht"
        })
    }

    response = sendEmail.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert body["error"] == "fehlende Parameter: to oder message"


def test_missing_message():
    event = {
        "httpMethod": "POST",
        "body": json.dumps({
            "to": "test@example.com"
        })
    }

    response = sendEmail.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert body["error"] == "fehlende Parameter: to oder message"


@patch.object(sendEmail.ses, "send_email")
def test_send_email_success(mock_send_email):
    mock_send_email.return_value = {
        "MessageId": "abc123"
    }

    event = {
        "httpMethod": "POST",
        "body": json.dumps({
            "to": "test@example.com",
            "subject": "Test Betreff",
            "message": "Hallo BrewVis"
        })
    }

    response = sendEmail.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert body["messageId"] == "abc123"
    mock_send_email.assert_called_once()


@patch.object(sendEmail.ses, "send_email")
def test_send_email_with_default_subject(mock_send_email):
    mock_send_email.return_value = {
        "MessageId": "default123"
    }

    event = {
        "httpMethod": "POST",
        "body": json.dumps({
            "to": "test@example.com",
            "message": "Nachricht ohne Betreff"
        })
    }

    response = sendEmail.lambda_handler(event, None)

    assert response["statusCode"] == 200

    call_args = mock_send_email.call_args[1]
    assert call_args["Message"]["Subject"]["Data"] == "Benachrichtigung von BrewVis"


@patch.object(sendEmail.ses, "send_email")
def test_send_email_client_error(mock_send_email):
    mock_send_email.side_effect = ClientError(
        {
            "Error": {
                "Code": "MessageRejected",
                "Message": "Email address is not verified"
            }
        },
        "SendEmail"
    )

    event = {
        "httpMethod": "POST",
        "body": json.dumps({
            "to": "test@example.com",
            "message": "Testnachricht"
        })
    }

    response = sendEmail.lambda_handler(event, None)
    body = json.loads(response["body"])

    assert response["statusCode"] == 500
    assert "error" in body