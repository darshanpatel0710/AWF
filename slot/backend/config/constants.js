// Values shared by the model, the validation middleware and the controllers
module.exports = {
  TIME_SLOTS: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'],
  VISIT_TYPES: ['in-person', 'video'],
  // The only allowed order of appointment statuses (doctor moves forward one step at a time)
  STATUS_FLOW: ['booked', 'checked-in', 'in-consultation', 'completed'],
  VIDEO_DISCOUNT: 0.8, // video consultation costs 80% of the normal fee
};
