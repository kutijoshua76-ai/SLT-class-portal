export function BrandCrest({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/slt-logo.jpg"
      alt="NASTES SLT Official Logo"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded-full object-cover border-2 border-[#a855f7]/60 bg-white shrink-0 shadow-xs"
    />
  );
}
