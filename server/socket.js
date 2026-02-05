const { Server } = require('socket.io');
let io = null;

function init(httpServer) {
  if (io) return io;
  io = new Server(httpServer, {
    cors: { origin: '*' }
  });

  io.on('connection', (socket) => {
    console.log('socket connected', socket.id);
  });

  return io;
}

function emit(event, data) {
  if (!io) return;
  io.emit(event, data);
}

module.exports = { init, emit };
