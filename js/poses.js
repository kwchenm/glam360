// Every pose, in the order share codes store them: the order must not change.
export const POSES = [
  { id: 'stand', name: '自然站姿' },
  { id: 'hip', name: '叉腰' },
  { id: 'wave', name: '打招呼' },
  { id: 'walk', name: '走秀' },
  { id: 'cute', name: '可愛' },
  { id: 'heart', name: '比愛心' },
  { id: 'think', name: '托腮' },
];

// The poses whose pictures are in assets/2d/<pose>/ and can be worn now. Standing is always there.
export const READY = ['wave', 'cute', 'heart', 'walk'];
