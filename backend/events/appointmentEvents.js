const EventEmitter = require('events');

/**
 * Custom EventEmitter for appointment domain events.
 * Exported as a single shared instance across the backend process.
 */
class AppointmentEmitter extends EventEmitter {}

const appointmentEvents = new AppointmentEmitter();

module.exports = appointmentEvents;
