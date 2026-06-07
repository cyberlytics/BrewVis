import json
import boto3
import os
from datetime import datetime, timedelta

dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('TABLE_NAME')
table = dynamodb.Table(table_name)

def lambda_handler(event, context):
    query_params = event.get('queryStringParameters') or {}
    hours = int(query_params.get('hours', '24'))
    sensor_id = query_params.get('sensorId')

    start_time = (datetime.utcnow() - timedelta(hours=hours)).isoformat() + 'Z'

    try:
        if sensor_id:
            response = table.query(
                KeyConditionExpression='sensorId = :sid AND #ts >= :start',
                ExpressionAttributeNames={'#ts': 'timestamp'},
                ExpressionAttributeValues={':sid': sensor_id, ':start': start_time}
            )
        else:
            response = table.scan()

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps(response.get('Items', []), default=str)
        }
    except Exception as e:
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({'error': str(e)})
        }
