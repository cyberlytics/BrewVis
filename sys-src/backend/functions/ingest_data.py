import json
import boto3
import os
from datetime import datetime
from decimal import Decimal

dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('TABLE_NAME')
table = dynamodb.Table(table_name) if table_name else None
VALID_TOKEN = "datenlogging2026"

def lambda_handler(event, context):
    print("Full event received:", json.dumps(event))
    
    # Vorrangig nach queryStringParameters suchen (Proxy-Integration)
    # Sonst alternative multiValueQueryStringParameters verwenden
    query_params = event.get('queryStringParameters') or event.get('multiValueQueryStringParameters')
    
    # Wenn keine Parameter gefunden wurden
    if not query_params:
        return {
            'statusCode': 400,
            'body': json.dumps({
                'message': 'No query parameters received.',
                'received_event_structure': list(event.keys())
            })
        }

    token = query_params.get('token')
    if token != VALID_TOKEN:
        return {'statusCode': 403, 'body': json.dumps({'message': 'Invalid token'})}

    query_params.pop('token', None)
    now_iso = datetime.utcnow().isoformat() + 'Z'
    items_written = 0
    errors = []

    for sensor_id, value_str in query_params.items():
        try:
            try:
                item_value = Decimal(value_str)
            except:
                item_value = value_str
            table.put_item(Item={'sensorId': sensor_id, 'timestamp': now_iso, 'value': item_value})
            items_written += 1
        except Exception as e:
            errors.append(f"{sensor_id}: {str(e)}")

    return {
        'statusCode': 200 if not errors else 207,
        'body': json.dumps({
            'items_written': items_written,
            'errors': errors,
            'timestamp': now_iso,
            'params_received': query_params
        })
    }