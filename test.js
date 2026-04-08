const http = require('http');

http.get('http://localhost:3000/outlet-analysis/Cafe%20A', (res) => {
  let data = '';
  res.on('data', chunk => {
    data += chunk;
  });
  res.on('end', () => {
    console.log("Status:", res.statusCode);
    console.log("Body:", data);
  });
}).on('error', err => console.log('Error:', err.message));
