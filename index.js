const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');

// Load environment variables from .env file
require('dotenv').config();

// Check if env variables are loaded
const envFilePath = path.join(__dirname, '.env');
console.log('Loading environment variables from:', envFilePath);

if (fs.existsSync(envFilePath)) {
  console.log('.env file exists');
  const envContent = fs.readFileSync(envFilePath, 'utf8');
  console.log('ENV file content preview (first 50 chars):', envContent.substring(0, 50));
} else {
  console.log('WARNING: .env file does not exist at path:', envFilePath);
}

const app = express();
const PORT = process.env.SERVER_PORT || 3000;

// Log all environment variables for debugging
console.log('Environment variables loaded:');
console.log('- SERVER_PORT:', process.env.SERVER_PORT);
console.log('- API_KEYS exists:', !!process.env.API_KEYS);
if (process.env.API_KEYS) {
  console.log('- API_KEYS length:', process.env.API_KEYS.length);
}

// Middleware
app.use(cors());
app.use(express.json());

// API Key Authentication Middleware
const authenticateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey) {
    return res.status(401).json({ error: 'Unauthorized: API Key is required' });
  }
  
  // For development/testing, allow these hardcoded keys if env variables aren't loaded
  const hardcodedKeys = [
    'c5d119e9e8fea725b4a716024e700ff4',
    'e05a279b91d0db0ceb520086ca8f8628',
    '205a5c77f44ec87797bccef5cebfacd3',
    '8f72801d32713ff11163d7f353059e37',
    '21fc0af2a2c81305b1e8c9e6155c6268',
    'jtm8a8OPTf7YqF00RmOzlS6UzGbQlg',
    'test-api-key',
    'dev-api-key'
  ];
  
  let validApiKeys = [];
  
  // Try to get API keys from environment variables first
  if (process.env.API_KEYS) {
    console.log('Using API keys from environment variables');
    validApiKeys = process.env.API_KEYS.split(',').map(key => key.trim());
  } else {
    console.log('Environment variables not loaded, using hardcoded API keys');
    validApiKeys = hardcodedKeys;
  }
  
  // Also accept the original frontend API key if it exists
  if (process.env.VITE_APP_EMAIL_API_KEY && !validApiKeys.includes(process.env.VITE_APP_EMAIL_API_KEY)) {
    validApiKeys.push(process.env.VITE_APP_EMAIL_API_KEY);
  }
  
  // For debugging - show first few characters of each key
  console.log('Available API Keys:', validApiKeys.map(key => key.substring(0, 6) + '...'));
  console.log('Received API Key (first 6 chars):', apiKey.substring(0, 6) + '...');

  if (!validApiKeys.includes(apiKey)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API Key' });
  }

  console.log('API Key authentication successful');
  next();
};

// Email sending endpoint
app.post('/api/email/send', authenticateApiKey, async (req, res) => {
  try {
    // Extract all fields from the request body exactly as they come from the frontend
    const {
      name,
      address,
      email,
      reason,
      host,
      port,
      username,
      password,
      to,
      subject,
      text,
      html
    } = req.body;

    // Validate required fields from the UI form
    if (!name || !address || !email || !reason) {
      return res.status(400).json({ error: 'Missing required form fields' });
    }
    
    // Validate required SMTP and email fields
    if (!host || !port || !username || !password || !to || !subject) {
      return res.status(400).json({ error: 'Missing required email configuration fields' });
    }

    console.log('Received email request:', { name, email, address });

    // Create transporter with the SMTP details provided in the request
    const transporter = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: Number(port) === 465, // true for 465, false for other ports
      auth: {
        user: username,
        pass: password,
      },
    });

    // Send email with all the details provided in the request
    console.log('Sending email with the following details:');
    console.log('- From:', `"${name}" <${email}>`);
    console.log('- To:', to);
    console.log('- Subject:', subject);
    console.log('- HTML content length:', html ? html.length : 0);
    
    const info = await transporter.sendMail({
      from: `"${name}" <${email}>`,
      to,
      subject,
      text: text || `Registration from ${name}`,
      html: html || `<p>Registration from ${name}</p>`,
    });

    console.log('Email sent:', info.messageId);
    res.status(200).json({ success: true, messageId: info.messageId });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ error: error.message || 'Failed to send email' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Server is running' });
});

// Determine if we should use HTTPS
const useHttps = process.env.USE_HTTPS === 'true';

if (useHttps) {
  try {
    // SSL certificate paths - adjust these as needed
    const sslOptions = {
      key: fs.readFileSync('/etc/letsencrypt/live/handshake.greenhood.nl/privkey.pem'),
      cert: fs.readFileSync('/etc/letsencrypt/live/handshake.greenhood.nl/fullchain.pem')
    };

    // Create HTTPS server
    https.createServer(sslOptions, app).listen(443, () => {
      console.log('Email Server running on port 443 with HTTPS');
      console.log('Email API endpoint: https://handshake.greenhood.nl/api/email/send');
    });
  } catch (error) {
    console.error('Failed to start HTTPS server:', error.message);
    console.log('Falling back to HTTP server...');
    
    // Start HTTP server as fallback
    http.createServer(app).listen(PORT, () => {
      console.log(`Email Server running on port ${PORT} with HTTP (fallback mode)`);
      console.log(`Email API endpoint: http://localhost:${PORT}/api/email/send`);
    });
  }
} else {
  // Start HTTP server for local development
  http.createServer(app).listen(PORT, () => {
    console.log(`Email Server running on port ${PORT} with HTTP`);
    console.log(`Email API endpoint: http://localhost:${PORT}/api/email/send`);
  });
}
