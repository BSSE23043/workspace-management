// Circular display picture. Uses an uploaded image URI when present
// (users.avatar_custom_uri / avatarCustomUri), otherwise initials on the
// role colour — the mobile app's bundled DP images are 1x1 placeholders.
const initialsOf = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

export const Avatar = ({ name, src, size = 36, className = '' }) => {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  const usable = typeof src === 'string' && /^(data:image|https?:|blob:)/.test(src);
  return usable ? (
    <img className={`avatar ${className}`} style={style} src={src} alt={name || 'Profile picture'} />
  ) : (
    <span className={`avatar avatar-initials ${className}`} style={style} aria-label={name}>
      {initialsOf(name)}
    </span>
  );
};

export default Avatar;
