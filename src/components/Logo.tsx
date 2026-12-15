/* eslint-disable @next/next/no-img-element */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <img src="/logo.png" alt="Blason de l'école DAV-AMEN" width={size} height={size}
         className="rounded-full bg-white object-contain" />
  );
}
