// Offline unicode icon set — same glyph names as the mobile app's
// components/common/Icon.js, so screens can be ported without renaming.
const GLYPH_MAP = {
  menu: '☰',
  'arrow-back': '←',
  'chevron-back': '‹',
  'chevron-forward': '›',
  'chevron-down': '▾',
  'chevron-up': '▴',
  close: '✕',
  'close-circle': '⊗',
  checkmark: '✓',
  'checkmark-circle': '✓',
  'checkmark-done': '✓✓',
  add: '+',
  'add-circle': '⊕',
  trash: '🗑',
  search: '🔍',
  refresh: '↻',
  grid: '⊞',
  briefcase: '💼',
  business: '🏢',
  location: '📍',
  map: '🗺',
  calendar: '📅',
  time: '🕒',
  'shield-checkmark': '🛡',
  'lock-closed': '🔒',
  eye: '👁',
  'eye-off': '🙈',
  person: '👤',
  people: '👥',
  cash: '💵',
  wallet: '👛',
  ticket: '🎫',
  'chatbubble-ellipses': '💬',
  'alert-triangle': '⚠️',
  'alert-circle': '⚠️',
  flag: '🚩',
  camera: '📷',
  'log-out': '⎋',
  settings: '⚙',
  'document-text': '📄',
  moon: '☾',
  sun: '☀',
};

export const Icon = ({ name, size = 16, color, className = '', title }) => (
  <span
    className={`icon ${className}`}
    style={{ fontSize: size, color, width: size + 4, height: size + 4 }}
    aria-hidden={title ? undefined : true}
    role={title ? 'img' : undefined}
    aria-label={title}
  >
    {GLYPH_MAP[name] || '•'}
  </span>
);

export default Icon;
