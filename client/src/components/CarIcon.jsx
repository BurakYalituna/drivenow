// Simple car illustration used when a vehicle has no photo.
const COLORS = { Economy: '#2a9d8f', Compact: '#457b9d', SUV: '#e76f51', Premium: '#3d405b' };

export default function CarIcon({ category, imageUrl, alt }) {
  if (imageUrl) return <img className="car-img" src={imageUrl} alt={alt} />;
  const c = COLORS[category] || '#6c757d';
  const suv = category === 'SUV';
  return (
    <svg className="car-img" viewBox="0 0 240 120" role="img" aria-label={alt}>
      <rect width="240" height="120" fill="#f1f4f8" />
      <ellipse cx="120" cy="100" rx="95" ry="6" fill="#d9dee6" />
      <path d={suv
        ? 'M30 86 L34 58 Q38 48 52 46 L80 44 L100 26 Q106 22 116 22 L170 22 Q180 22 186 30 L200 46 Q214 48 214 60 L214 86 Z'
        : 'M28 86 L30 66 Q32 56 46 54 L78 50 L104 32 Q110 28 120 28 L160 28 Q170 28 178 36 L196 52 Q212 54 214 66 L214 86 Z'}
        fill={c} />
      <path d={suv ? 'M88 46 L106 30 L138 30 L138 46 Z' : 'M90 50 L110 36 L138 36 L138 50 Z'} fill="#ffffff" opacity="0.85" />
      <path d={suv ? 'M144 30 L170 30 Q176 30 180 36 L190 46 L144 46 Z' : 'M144 36 L162 36 Q168 36 172 42 L180 50 L144 50 Z'} fill="#ffffff" opacity="0.85" />
      <circle cx="68" cy="88" r="15" fill="#22252a" /><circle cx="68" cy="88" r="6" fill="#c9ced6" />
      <circle cx="176" cy="88" r="15" fill="#22252a" /><circle cx="176" cy="88" r="6" fill="#c9ced6" />
      <rect x="204" y="64" width="10" height="6" rx="2" fill="#ffd166" />
    </svg>
  );
}
