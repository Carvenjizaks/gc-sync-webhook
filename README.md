# Global Control Sync Webhook

## What This Does
Receives contact data from your website and auto-syncs to Global Control with proper tags.

## Setup

### 1. Deploy This Webhook
- Deploy to Vercel, Netlify, or any serverless platform
- Or run on your own server

### 2. Configure Your Website
Add this webhook URL to your form submissions:
```
POST https://your-webhook-url.com/api/sync
```

### 3. Send This Data Format
```json
{
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "tag": "NL-FF newsletter"
}
```

### Tag Mapping
- Newsletter subscriptions → `NL-FF newsletter`
- My Great Marriage → `MGM`
- Table Talk for Men → `TT4Men`

## API Endpoints

### POST /api/sync
Syncs a single contact to Global Control.

**Headers:**
```
Content-Type: application/json
```

**Body:**
```json
{
  "email": "required",
  "firstName": "optional",
  "lastName": "optional",
  "phone": "optional",
  "tag": "required - one of: NL-FF newsletter, MGM, TT4Men"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Contact synced and tagged",
  "contactId": "..."
}
```

### POST /api/batch-sync
Syncs multiple contacts at once.

**Body:**
```json
{
  "contacts": [
    {"email": "a@example.com", "firstName": "A", "tag": "MGM"},
    {"email": "b@example.com", "firstName": "B", "tag": "TT4Men"}
  ]
}
```

## Environment Variables
```
GLOBALCONTROL_API_KEY=9ee9d1006f37fe14b3b9fe06b15ce39d207e3b61d765914a1b6bc7a2f8030219
GLOBALCONTROL_API_URL=https://api.globalcontrol.io/api/ai
```

## Testing
```bash
curl -X POST https://your-webhook-url.com/api/sync \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","firstName":"Test","tag":"MGM"}'
```
