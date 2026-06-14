import json
import boto3
import os
from botocore.exceptions import ClientError

ses = boto3.client('ses', region_name='eu-central-1')

def lambda_handler(event, context):
    # OPTIONS Preflight (wird von API Gateway automatisch geroutet)
    if event.get('httpMethod') == 'OPTIONS':
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST,OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type,X-API-Key'
            },
            'body': ''
        }
    
    # POST – eigentlicher Mailversand
    try:
        body = json.loads(event.get('body', '{}'))
    except:
        return {
            'statusCode': 400,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': 'ungültiges JSON'})
        }
    
    to_email = body.get('to')
    subject = body.get('subject', 'Benachrichtigung von BrewVis')
    message = body.get('message')
    
    if not to_email or not message:
        return {
            'statusCode': 400,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': 'fehlende Parameter: to oder message'})
        }
    
    # Optional: API-Key prüfen (wenn gewünscht, wieder einkommentieren)
    # api_key = event.get('headers', {}).get('x-api-key')
    # if api_key != os.environ.get('EMAIL_SECRET'):
    #     return {
    #         'statusCode': 401,
    #         'headers': {'Access-Control-Allow-Origin': '*'},
    #         'body': json.dumps({'error': 'unauthorized'})
    #     }
    
    try:
        response = ses.send_email(
            Source='noreply@brewvis.de',
            Destination={'ToAddresses': [to_email]},
            Message={
                'Subject': {'Data': subject, 'Charset': 'UTF-8'},
                'Body': {
                    'Text': {'Data': message, 'Charset': 'UTF-8'},
                    'Html': {'Data': f'<html><body><p>{message}</p></body></html>', 'Charset': 'UTF-8'}
                }
            }
        )
        return {
            'statusCode': 200,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'messageId': response['MessageId']})
        }
    except ClientError as e:
        print(f"SES Fehler: {e}")
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
