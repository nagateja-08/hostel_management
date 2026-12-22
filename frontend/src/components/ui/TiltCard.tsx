import React, { useRef, useState } from 'react';

interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  maxTilt?: number;
  className?: string;
}

export function TiltCard({
  children,
  maxTilt = 4,
  className = '',
  style,
  ...props
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState(
    'perspective(950px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)'
  );
  const [glarePos, setGlarePos] = useState({ x: 50, y: 20, opacity: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);
    setTransform(
      `perspective(950px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -2px, 6px)`
    );
    setGlarePos({
      x: Math.round(px * 100),
      y: Math.round(py * 100),
      opacity: 1,
    });
  };

  const handleMouseLeave = () => {
    setTransform('perspective(950px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)');
    setGlarePos((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform,
        willChange: 'transform',
        ...style,
      }}
      className={`tilt-card-inner relative overflow-hidden card-3d ${className}`}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: glarePos.opacity,
          background: `radial-gradient(280px circle at ${glarePos.x}% ${glarePos.y}%, rgba(23, 76, 60, 0.055), transparent 65%)`,
        }}
      />
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}
