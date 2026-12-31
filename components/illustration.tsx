export function Illustration() {
  return (
    <svg className="illustration" viewBox="0 0 310 210" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fold" x2=".8" y2="1">
          <stop stopColor="#9988ff" />
          <stop offset="1" stopColor="#553be2" />
        </linearGradient>
        <linearGradient id="paper" x2=".9" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#f8f7ff" />
        </linearGradient>
        <filter id="shade" x="-50%" y="-50%" width="200%" height="220%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#372187" floodOpacity=".13" />
          <feDropShadow dx="0" dy="2" stdDeviation="1" floodColor="#372187" floodOpacity=".08" />
        </filter>
      </defs>
      <ellipse
        cx="155"
        cy="109"
        rx="128"
        ry="66"
        transform="rotate(-17 155 109)"
        stroke="#ccc6fb"
        strokeDasharray="4 6"
      />
      <circle cx="151" cy="104" r="91" fill="#eeebff" />
      <g transform="rotate(-13 147 107)" filter="url(#shade)">
        <rect x="93" y="38" width="109" height="136" rx="12" fill="#d8d3ff" stroke="#bcb3ff" />
        <path d="M94 66h106v98a10 10 0 0 1-10 10h-86a10 10 0 0 1-10-10z" fill="url(#fold)" />
      </g>
      <g transform="rotate(8 162 104)" filter="url(#shade)">
        <rect x="108" y="25" width="112" height="145" rx="12" fill="url(#paper)" stroke="#d5d1f3" />
        <rect x="126" y="45" width="43" height="8" rx="4" fill="#6850ea" />
        <rect x="126" y="62" width="75" height="4" rx="2" fill="#dad7ed" />
        <rect x="126" y="71" width="57" height="4" rx="2" fill="#dad7ed" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={"translate(126 " + (90 + i * 21) + ")"}>
            <rect
              width="12"
              height="12"
              rx="3.5"
              fill={i === 2 ? "white" : "#ded9ff"}
              stroke="#c6baff"
            />
            {i !== 2 && (
              <path
                d="m3 6 2 2 4-5"
                stroke="#6445ef"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <rect x="20" y="4" width={i === 2 ? 38 : 52} height="4" rx="2" fill="#cbc8e4" />
          </g>
        ))}
      </g>
      <g transform="rotate(-8 90 65)" filter="url(#shade)">
        <path
          d="M67 43h35a10 10 0 0 1 10 10v18a10 10 0 0 1-10 10H86L73 91V81h-6a10 10 0 0 1-10-10V53a10 10 0 0 1 10-10"
          fill="url(#fold)"
          stroke="#806afa"
        />
        {[74, 84, 94].map((x) => (
          <circle key={x} cx={x} cy="62" r="2.8" fill="white" />
        ))}
      </g>
      <g filter="url(#shade)">
        <circle cx="217" cy="145" r="25" fill="#fff" />
        <circle cx="217" cy="145" r="20" fill="#24b990" />
        <path
          d="m208 145 6 6 12-13"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <path d="M242 42q0 12 11 13-11 1-11 13-1-12-12-13 11-1 12-13" fill="#f7b748" />
      <path d="M64 124q0 9 9 10-9 1-9 10-1-9-10-10 9-1 10-10" fill="#9682fa" />
      <circle cx="257" cy="113" r="3" fill="#9886fd" />
      <circle cx="46" cy="100" r="3" fill="#ffc262" />
    </svg>
  );
}
