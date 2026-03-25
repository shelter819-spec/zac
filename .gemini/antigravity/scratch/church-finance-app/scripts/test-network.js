const https = require('https');

console.log('Testing Google Sheets access...');

const url = 'https://docs.google.com/spreadsheets/d/1HN_QOKHaxaa3PVHKsMZdjOqOiSEbHzDRRrlEBwYQxHI/export?format=csv&gid=1498528129';

const req = https.get(url, { timeout: 15000 }, (res) => {
    console.log('Status:', res.statusCode);
    if (res.headers.location) {
        console.log('Redirect to:', res.headers.location.substring(0, 100));
    }
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
        console.log('Data length:', data.length);
        console.log('First 300 chars:', data.substring(0, 300));
    });
});

req.on('error', (e) => {
    console.error('Network error:', e.message);
});

req.on('timeout', () => {
    console.error('Request timed out after 15 seconds');
    req.destroy();
});
