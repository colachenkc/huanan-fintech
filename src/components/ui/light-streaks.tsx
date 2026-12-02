// 左上角的兩道模糊藍色光帶（產品介紹頁與 App 背景共用）
export function LightStreaks({ className = "absolute top-0 left-0 z-0 pointer-events-none" }: { className?: string }) {
  return (
    <svg width="358" height="483" viewBox="0 0 358 483" className={className} fill="none" aria-hidden="true">
      <g filter="url(#streak_blur_a)">
        <rect x="-86.9961" y="-33.114" width="72" height="541" rx="36" transform="rotate(-30.8182 -86.9961 -33.114)" fill="url(#streak_grad_a)" />
      </g>
      <g filter="url(#streak_blur_b)">
        <rect x="-17" y="-135.113" width="50.0937" height="541" rx="25.0469" transform="rotate(-30.8182 -17 -135.113)" fill="url(#streak_grad_b)" />
      </g>
      <defs>
        <filter id="streak_blur_a" x="-137.641" y="-120.646" width="440.285" height="602.787" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="32" />
        </filter>
        <filter id="streak_blur_b" x="-71.707" y="-215.486" width="429.598" height="599.69" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="32" />
        </filter>
        <linearGradient id="streak_grad_a" x1="-50.9961" y1="-33.114" x2="-50.9961" y2="507.886" gradientUnits="userSpaceOnUse">
          <stop stopColor="#91bbfb" />
          <stop offset="1" stopColor="#E6F1FF" />
        </linearGradient>
        <linearGradient id="streak_grad_b" x1="8.04686" y1="-135.113" x2="8.04686" y2="405.887" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8dbafd" />
          <stop offset="1" stopColor="#c1d9f8" />
        </linearGradient>
      </defs>
    </svg>
  );
}
