import React from 'react';

interface Cube3DProps {
  size: number;
  variant?: 'forest' | 'sage' | 'ivory' | 'amber';
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
}

function Cube3D({
  size,
  variant = 'sage',
  rotateX = -24,
  rotateY = 38,
  rotateZ = 0,
}: Cube3DProps) {
  const half = size / 2;

  const palettes = {
    forest: {
      top: 'linear-gradient(135deg, #25735B 0%, #1B5A47 100%)',
      left: 'linear-gradient(180deg, #174C3C 0%, #113A2E 100%)',
      right: 'linear-gradient(180deg, #123D30 0%, #0C2A21 100%)',
      border: 'rgba(255, 255, 255, 0.16)',
      shadow: '0 28px 46px -14px rgba(17, 58, 46, 0.42)',
    },
    sage: {
      top: 'linear-gradient(135deg, #EFF5EE 0%, #DDE8DE 100%)',
      left: 'linear-gradient(180deg, #D5E2D6 0%, #C2D2C4 100%)',
      right: 'linear-gradient(180deg, #BCCCBF 0%, #A9BCA9 100%)',
      border: 'rgba(255, 255, 255, 0.72)',
      shadow: '0 26px 40px -16px rgba(32, 37, 34, 0.18)',
    },
    ivory: {
      top: 'linear-gradient(135deg, #FFFFFF 0%, #F1F5EF 100%)',
      left: 'linear-gradient(180deg, #E5ECE3 0%, #D5DFD3 100%)',
      right: 'linear-gradient(180deg, #CFD9CD 0%, #BECAC0 100%)',
      border: 'rgba(255, 255, 255, 0.85)',
      shadow: '0 24px 36px -16px rgba(32, 37, 34, 0.15)',
    },
    amber: {
      top: 'linear-gradient(135deg, #EBB554 0%, #D99A32 100%)',
      left: 'linear-gradient(180deg, #C78924 0%, #A9721A 100%)',
      right: 'linear-gradient(180deg, #A36D18 0%, #865710 100%)',
      border: 'rgba(255, 255, 255, 0.35)',
      shadow: '0 22px 38px -14px rgba(169, 114, 26, 0.32)',
    },
  }[variant];

  const faceBase: React.CSSProperties = {
    position: 'absolute',
    width: size,
    height: size,
    borderRadius: Math.max(8, Math.round(size * 0.14)),
    border: `1px solid ${palettes.border}`,
    backfaceVisibility: 'visible',
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        perspective: '900px',
        filter: `drop-shadow(${palettes.shadow})`,
      }}
    >
      <div
        className="preserve-3d relative h-full w-full"
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
        }}
      >
        {/* Front */}
        <div
          style={{
            ...faceBase,
            background: palettes.left,
            transform: `translateZ(${half}px)`,
          }}
        />
        {/* Back */}
        <div
          style={{
            ...faceBase,
            background: palettes.right,
            transform: `rotateY(180deg) translateZ(${half}px)`,
          }}
        />
        {/* Right */}
        <div
          style={{
            ...faceBase,
            background: palettes.right,
            transform: `rotateY(90deg) translateZ(${half}px)`,
          }}
        />
        {/* Left */}
        <div
          style={{
            ...faceBase,
            background: palettes.left,
            transform: `rotateY(-90deg) translateZ(${half}px)`,
          }}
        />
        {/* Top */}
        <div
          style={{
            ...faceBase,
            background: palettes.top,
            transform: `rotateX(90deg) translateZ(${half}px)`,
          }}
        />
        {/* Bottom */}
        <div
          style={{
            ...faceBase,
            background: palettes.right,
            transform: `rotateX(-90deg) translateZ(${half}px)`,
          }}
        />
      </div>
    </div>
  );
}

export function Backdrop3D({ offset }: { offset: { x: number; y: number } }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 75% 60% at 50% 10%, #F4F7F3 0%, #E1E9E0 52%, #D4DFD3 100%)',
      }}
    >
      {/* Ambient emerald & warm gold atmospheric depth glows */}
      <div
        className="absolute -left-24 -top-20 h-[440px] w-[440px] rounded-full opacity-55 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(23,76,60,0.22) 0%, transparent 70%)',
          transform: `translate3d(${offset.x * -14}px, ${offset.y * -14}px, 0)`,
          transition: 'transform 260ms ease-out',
        }}
      />
      <div
        className="absolute -right-20 bottom-[-60px] h-[480px] w-[480px] rounded-full opacity-60 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(23,76,60,0.20) 0%, transparent 72%)',
          transform: `translate3d(${offset.x * 16}px, ${offset.y * 16}px, 0)`,
          transition: 'transform 260ms ease-out',
        }}
      />
      <div
        className="absolute left-[18%] bottom-[12%] h-[280px] w-[280px] rounded-full opacity-45 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(217,154,50,0.18) 0%, transparent 70%)',
        }}
      />

      {/* Receding 3D Perspective Architectural Floor Plane */}
      <div
        className="absolute inset-x-[-20%] bottom-[-18%] h-[68vh]"
        style={{
          perspective: '720px',
        }}
      >
        <div
          className="iso-floor-grid h-full w-full"
          style={{
            transform: `rotateX(66deg) translate3d(${offset.x * 10}px, ${offset.y * 6}px, 0)`,
            transition: 'transform 260ms ease-out',
          }}
        />
      </div>

      {/* Floating 3D Architectural Geometric Prisms (left & right depth wings) */}
      <div
        className="hidden sm:block absolute left-[7%] top-[18%] animate-float-3d"
        style={{
          transform: `translate3d(${offset.x * -24}px, ${offset.y * -20}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={92} variant="forest" rotateX={-24} rotateY={36} rotateZ={6} />
      </div>

      <div
        className="hidden md:block absolute left-[14%] bottom-[18%] animate-float-3d-rev"
        style={{
          transform: `translate3d(${offset.x * -14}px, ${offset.y * -12}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={68} variant="ivory" rotateX={-20} rotateY={-34} rotateZ={-8} />
      </div>

      <div
        className="hidden lg:block absolute left-[24%] top-[11%] animate-float-3d-rev"
        style={{
          transform: `translate3d(${offset.x * -8}px, ${offset.y * -8}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={38} variant="amber" rotateX={-28} rotateY={42} rotateZ={10} />
      </div>

      <div
        className="hidden sm:block absolute right-[8%] top-[22%] animate-float-3d-rev"
        style={{
          transform: `translate3d(${offset.x * 22}px, ${offset.y * 18}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={86} variant="sage" rotateX={-22} rotateY={-40} rotateZ={-6} />
      </div>

      <div
        className="hidden md:block absolute right-[13%] bottom-[16%] animate-float-3d"
        style={{
          transform: `translate3d(${offset.x * 28}px, ${offset.y * 22}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={74} variant="forest" rotateX={-26} rotateY={-32} rotateZ={8} />
      </div>

      <div
        className="hidden lg:block absolute right-[23%] top-[12%] animate-float-3d"
        style={{
          transform: `translate3d(${offset.x * 10}px, ${offset.y * 10}px, 0)`,
          transition: 'transform 240ms ease-out',
        }}
      >
        <Cube3D size={42} variant="ivory" rotateX={-18} rotateY={34} rotateZ={-10} />
      </div>

      {/* Crisp Subtle Horizon Platform Ring behind center card */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[540px] w-[540px] rounded-full border border-[#174C3C]/10"
        style={{
          boxShadow: 'inset 0 0 80px rgba(255, 255, 255, 0.45)',
        }}
      />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[680px] w-[680px] rounded-full border border-[#174C3C]/[0.06]" />
    </div>
  );
}
