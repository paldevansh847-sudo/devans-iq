export function BrandLogo({ showTagline = false }: { showTagline?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C5CFC] to-[#22D3EE] p-[1px]">
        <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#080D18]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              d="M5 6.5C5 5.67 5.67 5 6.5 5H13.5C16.54 5 19 7.46 19 10.5C19 13.54 16.54 16 13.5 16H9L5.5 19V6.5Z"
              stroke="url(#devans-grad)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="10.5" r="1.75" fill="#22D3EE" />
            <defs>
              <linearGradient id="devans-grad" x1="5" y1="5" x2="19" y2="19" gradientUnits="userSpaceOnUse">
                <stop stopColor="#7C5CFC" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
      <div className="flex flex-col">
        <span className="text-sm font-bold tracking-wide text-[#F8FAFC]">
          DEVANS <span className="text-[#22D3EE]">IQ</span>
        </span>
        {showTagline && (
          <span className="text-[11px] text-[#94A3B8]">
            Intelligence Behind Every Conversation
          </span>
        )}
      </div>
    </div>
  )
}
