const EventEmitter = require('events');

// Custom emitter class; ONE shared instance is exported for the whole app
class AppointmentEvents extends EventEmitter {}

module.exports = new AppointmentEvents();
