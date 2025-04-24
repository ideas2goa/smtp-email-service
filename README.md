# Email Server for GreenHood Ambassador

This is a local Express.js server that replicates the functionality of the original email service at `https://outboundemail-qed4z.ondigitalocean.app`. It uses the exact same API structure and authentication method, so the frontend application can seamlessly switch between the original and local server.

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Update frontend to use local server:
   ```
   node update-env.js
   ```
   This will create a backup of your original .env file and update it to use the local server.

3. Start the server:
   ```
   npm start
   ```
   For development with auto-restart:
   ```
   npm run dev
   ```

4. When you're done testing, restore the original .env file:
   ```
   node restore-env.js
   ```

## API Endpoint

### Send Email

**Endpoint:** `POST /api/email/send`

**Headers:**
- Content-Type: application/json
- x-api-key: [Your API Key]

The server accepts multiple API keys defined in the `.env` file:
- API keys are defined in the `API_KEYS` variable as a comma-separated list
- By default, it includes the original API key, test keys, and any custom keys you add
- You can easily add more API keys by updating the `API_KEYS` variable

**Request Body:**
```json
{
  "name": "John Doe",
  "address": "0x1234567890abcdef1234567890abcdef12345678",
  "email": "john.doe@example.com",
  "reason": "I'm interested in becoming an ambassador",
  "host": "smtp.example.com",
  "port": 587,
  "username": "your-email@example.com",
  "password": "your-password",
  "to": "recipient@example.com",
  "subject": "New Ambassador Registration",
  "text": "Plain text version of the email",
  "html": "<h2>HTML version of the email</h2>"
}
```

### Health Check

**Endpoint:** `GET /api/health`

Use this to verify the server is running: `http://localhost:3000/api/health`

## Testing with Postman

1. Set the request URL to: `http://localhost:3000/api/email/send`
2. Set the request method to: `POST`
3. Add the header: `x-api-key: test-api-key` (or any of the valid API keys)
4. Add the header: `Content-Type: application/json`
5. Add the following JSON body (replace with your actual SMTP details):

```json
{
  "name": "John Doe",
  "address": "0x1234567890abcdef1234567890abcdef12345678",
  "email": "john.doe@example.com",
  "reason": "I'm interested in becoming an ambassador",
  "host": "email.365always.online",
  "port": 465,
  "username": "noreply@ideas2goal.com",
  "password": "your-smtp-password",
  "to": "support@greenhood.nl",
  "subject": "New Registration Submission from Website",
  "text": "New Registration Submission",
  "html": "<h2>New Registration Submission</h2><p><strong>Name:</strong> John Doe</p><p><strong>Address:</strong> 0x1234567890abcdef1234567890abcdef12345678</p><p><strong>Email:</strong> john.doe@example.com</p><p><strong>Reason:</strong></p><p>I'm interested in becoming an ambassador</p>"
}
```
