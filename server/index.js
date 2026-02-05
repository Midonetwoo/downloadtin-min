const path = require('path');
const express = require('express');
const http = require('http');
const socketModule = require('./socket');
const downloadRoute = require('./routes/download');
const cleanupService = require('./services/cleanupService');

const app = express();
app.use(express.json());

app.use(express.static(path.join(__dirname, '..', 'client')));
app.use('/downloads', express.static(path.join(__dirname, 'downloads')));

app.use('/api', downloadRoute);

const server = http.createServer(app);

const io = socketModule.init(server);

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

// start cleanup service
cleanupService.start({ downloadsDir: path.join(__dirname, 'downloads'), ttlHours: 24 });
