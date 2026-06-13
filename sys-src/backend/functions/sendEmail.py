import json
import boto3

ses = boto3.client('ses', region_name='eu-central-1')

def lambda_handler(event, context):
    body = json.loads(event.get('body', '{}'))

    ses.send_email(
        Source='noreply@brewvis.de',
        Destination={'ToAddresses': [body['to']]},
        Message={
            'Subject': {'Data': body.get('subject', 'Benachrichtigung von BrewVis'), 'Charset': 'UTF-8'},
            'Body': {
                'Text': {'Data': body['message'], 'Charset': 'UTF-8'},
            }
        }
    )

    return {
        'statusCode': 200,
        'headers': {'Access-Control-Allow-Origin': '*'},
        'body': json.dumps({'ok': True})
    }
