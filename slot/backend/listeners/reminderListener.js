const appointmentEvents = require('../events/appointmentEvents');

let registered = false; // guard so the listener is attached only once

function registerReminderListener() {
  if (registered) return;
  registered = true;

  appointmentEvents.on('appointment-booked', async (data) => {
    try {
      console.log(`[REMINDER] start ${new Date().toISOString()} - ${data.appointmentNo} (${data.doctorName}, ${data.timeSlot})`);
      await new Promise((resolve) => setTimeout(resolve, 2000)); // simulated SMS gateway delay
      console.log(`[REMINDER] done  ${new Date().toISOString()} - SMS sent for ${data.appointmentNo}`);
    } catch (err) {
      // A listener error must never crash the server
      console.error('[REMINDER] failed:', err.message);
    }
  });
}

module.exports = registerReminderListener;
