const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Registers the async SMS reminder listener once on module load.
 * Runs non-blocking after POST /appointments sends its 201 response.
 */
appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(
      `[REMINDER] start ${new Date().toISOString()} - Preparing SMS for ${appointmentNo} (${doctorName}, ${date} ${timeSlot})`
    );

    await delay(2000);

    console.log(
      `[REMINDER] done ${new Date().toISOString()} - SMS reminder sent for ${appointmentNo}`
    );
  } catch (err) {
    console.error(
      `[REMINDER] error ${new Date().toISOString()} - Failed to process reminder:`,
      err.message
    );
  }
});
