const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with original extension
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit per file
});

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

// Email sending endpoint without attachments
app.post('/api/email/send', authenticateApiKey, async (req, res) => {
  try {
    // Extract all fields from the request body exactly as they come from the frontend
    const {
      host,
      port,
      username,
      password,
      name,
      email,
      fromEmail, // Optional parameter for controlled FROM address
      to,
      subject,
      text,
      html,
      reason
    } = req.body;

    // Validate required fields from the UI form
    if (!name || !email) {
      return res.status(400).json({ error: 'Missing required form fields' });
    }
    
    // Validate required SMTP and email fields
    if (!host || !port || !username || !password || !to || !subject) {
      return res.status(400).json({ error: 'Missing required email configuration fields' });
    }

    console.log('Received email request:', { name, email });

    // Log SMTP configuration (without password)
    

    // Create transporter with the SMTP details provided in the request
    const transporter = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: false, // Force STARTTLS
      requireTLS: true, // Force STARTTLS
      auth: {
        user: username,
        pass: password,
        method: 'LOGIN' // Explicitly specify LOGIN authentication method
      },
      tls: {
        rejectUnauthorized: false, // Accept self-signed certificates
        minVersion: 'TLSv1.2',     // Use TLS 1.2 or higher
        ciphers: 'HIGH:MEDIUM:!aNULL:!MD5:!RC4'
      },
      debug: true // Enable debug logs
    });

    // Use fromEmail if provided, otherwise fall back to the user's email
    const fromAddress = fromEmail ? fromEmail : `"${name}" <${email}>`;
    console.log('- Using from address:', fromAddress);

    // Send email with all the details provided in the request
    console.log('Sending email with the following details:');
    console.log('- From:', fromAddress);
    console.log('- To:', to);
    console.log('- Subject:', subject);
    console.log('- HTML content length:', html ? html.length : 0);
    
    
    const info = await transporter.sendMail({
      from: fromAddress,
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

// Email sending endpoint with attachments
app.post('/api/email/send-with-attachment', upload.array('attachments', 3), authenticateApiKey, async (req, res) => {
  try {
    // Extract fields from the request body
    const {
      name,
      email,
      fromEmail, // Optional parameter for controlled FROM address
      host,
      port,
      username,
      password,
      to,
      subject,
      text,
      html,
      feedbackType // Can be 'bug', 'feedback', or 'idea'
    } = req.body;

    // Validate required fields
    if (!name || !email) {
      return res.status(400).json({ error: 'Missing required form fields' });
    }
    
    // Validate required SMTP and email fields
    if (!host || !port || !username || !password || !to || !subject) {
      return res.status(400).json({ error: 'Missing required email configuration fields' });
    }

    console.log('Received email request with attachments:', { name, email, feedbackType });
    console.log('Attachments:', req.files ? req.files.length : 0);

    // Create transporter with the SMTP details provided
    const transporter = nodemailer.createTransport({
      host,
      port: Number(port),
      secure: false, // Force STARTTLS
      requireTLS: true, // Force STARTTLS
      auth: {
        user: username,
        pass: password,
        method: 'LOGIN'
      },
      tls: {
        rejectUnauthorized: false, // Accept self-signed certificates
        minVersion: 'TLSv1.2',     // Use TLS 1.2 or higher
        ciphers: 'HIGH:MEDIUM:!aNULL:!MD5:!RC4'
      },
      debug: true // Enable debug logs
    });

    // Use fromEmail if provided, otherwise fall back to the user's email
    const fromAddress = fromEmail ? `"${name}" <${fromEmail}>` : `"${name}" <${email}>`;
    console.log('- Using from address:', fromAddress);
    
    // Prepare email options
    const mailOptions = {
      from: fromAddress,
      to,
      subject: `${subject} - ${feedbackType || 'Feedback'}`,
      text: text || `Feedback from ${name}`,
      html: html || `<p>Feedback from ${name}</p>`,
      attachments: []
    };

    // Add attachments if available
    if (req.files && req.files.length > 0) {
      mailOptions.attachments = req.files.map(file => ({
        filename: file.originalname,
        path: file.path
      }));
    }

    console.log('Sending email with attachments...');
    const info = await transporter.sendMail(mailOptions);

    // Clean up temporary attachment files after sending
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        fs.unlink(file.path, (err) => {
          if (err) console.error(`Error deleting file ${file.path}:`, err);
        });
      });
    }

    console.log('Email with attachments sent:', info.messageId);
    res.status(200).json({ success: true, messageId: info.messageId });
  } catch (error) {
    console.error('Error sending email with attachments:', error);
    res.status(500).json({ error: error.message || 'Failed to send email with attachments' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Email API endpoint: http://localhost:${PORT}/api/email/send`);
  console.log(`Email API endpoint with attachments: http://localhost:${PORT}/api/email/send-with-attachment`);
});
