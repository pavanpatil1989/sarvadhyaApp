# Sarvdnya Glass — Backend

Python 3.12 Lambda functions deployed via **Serverless Framework**.

## Prerequisites

```bash
npm install -g serverless
pip install boto3
```

## Setup

### 1. Store the JWT secret in SSM Parameter Store
```bash
aws ssm put-parameter \
  --name /sarvdnya/prod/jwt_secret \
  --value "your-strong-secret-here" \
  --type SecureString \
  --region ap-south-1
```

### 2. Deploy
```bash
# Deploy to prod (default)
sls deploy

# Deploy to a specific stage
sls deploy --stage dev
```

### 3. Get the API URL
After deploy, Serverless prints the endpoint URL. Copy it and set it in the frontend:
```
# frontend/.env
REACT_APP_API_URL=https://xxxxxxxxxx.execute-api.ap-south-1.amazonaws.com
```

## Local Development (optional)

Install the offline plugin:
```bash
npm install --save-dev serverless-offline
```

Run locally:
```bash
sls offline
# API available at http://localhost:4000
```

## API Endpoints

| Method | Path              | Description          |
|--------|-------------------|----------------------|
| POST   | /auth/login       | Login, get JWT token |
| GET    | /invoices         | List all invoices    |
| POST   | /invoices         | Create invoice       |
| GET    | /invoices/{id}    | Get single invoice   |
| DELETE | /invoices/{id}    | Delete invoice       |

## Demo Credentials
- `demo` / `demo123`
- `admin` / `admin@glass`

> Change these in `auth.py` → `DEMO_USERS` or replace with a DynamoDB users table.
