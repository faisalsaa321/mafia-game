// رسومات الشخصيات والمشاهد (SVG)
const face = (skin, dark) => `<path d="M42 50h36v22c0 14-9 22-18 22s-18-8-18-22z" fill="${skin}"/><path d="M60 50h18v22c0 14-9 22-18 22 8-6 9-26 0-44z" fill="${dark}"/><path d="M51 88h18v16H51z" fill="${dark}"/>`;
const body = (c, d) => `<path d="M6 140c0-26 16-38 40-41l14 10 14-10c24 3 40 15 40 41z" fill="${c}"/><path d="M60 109l14-10c24 3 40 15 40 41H72z" fill="${d}"/>`;
const eyes = `<path d="M49 65h6M65 65h6" stroke="#1c0f16" stroke-width="3.4" stroke-linecap="round"/>`;
const svg = (inner, vb = '0 0 120 140') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;

const ART = {
  mafia: svg(`${body('#2b1a26', '#1c0f16')}${face('#e0a57d', '#c08059')}
    <path d="M46 99l14 12 14-12 5 6-19 24-19-24z" fill="#eee4d1"/><path d="M56 110h8l5 30H51z" fill="#9a3540"/>
    <path d="M42 50h36v17q-18 7-36 0z" fill="#1c0f16"/><path d="M48 62l9 3M72 62l-9 3" stroke="#eee4d1" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M52 82q9 3 16-2" stroke="#1c0f16" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M36 44c0-24 6-34 14-32 5 1 6 4 10 4s7-5 12-4c9 2 13 14 13 32z" fill="#3b2433"/><path d="M36 36h49v11H36z" fill="#9a3540"/>
    <path d="M16 45c14 5 30 1 44 1s32 2 45-6c2 10-16 19-45 19S17 55 16 45z" fill="#2b1a26"/>`),
  detective: svg(`${body('#a5865a', '#876a42')}${face('#f0bd94', '#d49a6e')}
    <path d="M42 98l18 14-10 16-16-26zM78 98l-18 14 10 16 16-26z" fill="#c2a577"/>
    ${eyes}<path d="M50 77c4-5 8-3 10 0 2-3 6-5 10 0-4 5-8 4-10 2-2 2-6 3-10-2z" fill="#5a2f1c"/>
    <path d="M37 46c0-20 9-32 23-32s23 12 23 32z" fill="#4a7370"/><path d="M60 14c14 0 23 12 23 32H68c0-14-3-25-8-32z" fill="#365755"/>
    <path d="M28 47c10-6 54-6 64 0-6 7-58 7-64 0z" fill="#365755"/>
    <path d="M91 104l9 22" stroke="#1c0f16" stroke-width="7" stroke-linecap="round"/><circle cx="84" cy="86" r="17" fill="#d9f2ee" stroke="#1c0f16" stroke-width="5"/><path d="M75 82q3-7 10-7" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  doctor: svg(`${body('#f4efe6', '#d5e4e6')}${face('#c98a5e', '#a96c43')}
    <path d="M47 99l13 11 13-11 4 5-17 20-17-20z" fill="#7fa9ad"/>
    <path d="M40 104c-4 22 6 26 14 24M80 104c3 12 1 18-4 22" stroke="#1c0f16" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="75" cy="129" r="5.5" fill="#1c0f16"/>
    <path d="M40 54c-4-24 6-34 20-34s25 9 20 34c-4-9-8-12-20-12s-17 4-20 12z" fill="#2c1a14"/>
    <path d="M38 41q22-9 44 0v7q-22-9-44 0z" fill="#fff"/><circle cx="60" cy="37" r="10" fill="#cfe3ea" stroke="#1c0f16" stroke-width="3"/><circle cx="60" cy="37" r="3" fill="#1c0f16"/>
    <g fill="none" stroke="#1c0f16" stroke-width="2.6"><circle cx="51" cy="65" r="6.5"/><circle cx="69" cy="65" r="6.5"/><path d="M57.500 65h5"/></g><circle cx="51" cy="65" r="2" fill="#1c0f16"/><circle cx="69" cy="65" r="2" fill="#1c0f16"/>
    <path d="M52 80q8 6 16 0" stroke="#1c0f16" stroke-width="2.6" fill="none" stroke-linecap="round"/>`),
  joker: svg(`${body('#5b4872', '#443457')}${face('#e8dccb', '#cdbda8')}
    <path d="M30 104l12 14 9-9 9 13 9-13 9 9 12-14-16-9H46z" fill="#c2a05a"/>
    <path d="M52 54l4 9-4 9-4-9zM68 54l4 9-4 9-4-9z" fill="#5b4872"/><circle cx="52" cy="63" r="2.4" fill="#1d1418"/><circle cx="68" cy="63" r="2.4" fill="#1d1418"/>
    <path d="M48 77q12 11 24 0" stroke="#1d1418" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M60 46C58 22 40 8 24 16 12 22 10 36 12 48c6-10 16-10 24-2l4 8z" fill="#5b4872"/><path d="M60 46c2-24 20-38 36-30 12 6 14 20 12 32-6-10-16-10-24-2l-4 8z" fill="#c2a05a"/><path d="M42 48c4-20 10-30 18-34 8 4 14 14 18 34z" fill="#8a3b45"/>
    <path d="M37 45q23-8 46 0v9q-23-8-46 0z" fill="#1d1418"/><circle cx="12" cy="51" r="5.5" fill="#dcb877"/><circle cx="108" cy="51" r="5.500" fill="#dcb877"/><circle cx="60" cy="12" r="5.500" fill="#dcb877"/>`),
  citizen: svg(`<defs><pattern id="sh" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h9v9H0z" fill="#fff6ea"/><path d="M0 0h4.500v4.500H0zM4.500 4.500H9V9H4.500z" fill="#a8434c"/></pattern></defs>
    ${body('#fffdf8', '#e6dccb')}
    <path d="M33 46c0-22 11-33 27-33s27 11 27 33c0 24 8 44 16 58-14 8-24 6-30-2H47c-6 8-16 10-30 2 8-14 16-34 16-58z" fill="url(#sh)"/>
    ${face('#d99c6e', '#bb7c4f')}<path d="M40 56c2-10 9-14 20-14s18 4 20 14c-6-6-12-7-20-7s-14 1-20 7z" fill="#7d2f38"/>
    ${eyes}<path d="M44 73c2 16 9 23 16 23s14-7 16-23c-4 5-9 6-16 6s-12-1-16-6z" fill="#2c1a14"/><path d="M54 84q6 3 12 0" stroke="#d99c6e" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <path d="M34 33q26-11 52 0M33 40q27-11 54 0" stroke="#1c0f16" stroke-width="5" fill="none" stroke-linecap="round"/>`),
};
const HAT = svg(`<path d="M22 58C22 24 30 12 42 14c8 1 10 6 18 6s11-7 19-6c13 2 19 18 19 44z" fill="#eee4d1"/><path d="M22 44h76v14H22z" fill="#9a3540"/><path d="M2 58c20 7 38 2 58 2s40 3 58-6c1 14-22 24-58 24S3 72 2 58z" fill="#eee4d1"/>`, '0 0 120 92');

const town = (wall, win) => `<g fill="${wall}"><path d="M0 96h46v64H0zM40 76h40v84H40zM88 104h54v56H88zM150 60h22v100h-22zM180 92h58v68h-58zM246 74h42v86h-42zM296 100h50v60h-50zM340 84h60v76h-60z"/><path d="M150 60q11-26 22 0zM158 34h6v14h-6z"/><circle cx="161" cy="33" r="4"/></g><g fill="${win}"><path d="M10 110h9v13h-9zM52 90h8v12h-8zM64 112h8v12h-8zM100 118h10v13h-10zM120 118h10v13h-10zM192 106h10v13h-10zM216 106h10v13h-10zM256 88h8v12h-8zM270 112h8v12h-8zM308 114h10v13h-10zM354 98h10v13h-10zM376 120h10v13h-10z"/></g>`;
const scene = inner => `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${inner}</svg>`;
const SKY = {
  night: scene(`<path d="M0 0h400v160H0z" fill="#2f3852"/><circle cx="318" cy="42" r="28" fill="#eee4d1"/><circle cx="306" cy="36" r="25" fill="#2f3852"/><g fill="#eee4d1"><circle cx="40" cy="30" r="1.800"/><circle cx="96" cy="52" r="1.400"/><circle cx="126" cy="20" r="2"/><circle cx="206" cy="38" r="1.600"/><circle cx="250" cy="20" r="1.400"/><circle cx="376" cy="58" r="1.800"/></g>${town('#10131f', '#dcb877')}`),
  day: scene(`<path d="M0 0h400v160H0z" fill="#c99f78"/><circle cx="112" cy="84" r="52" fill="#eee4d1"/><path d="M230 34h70a10 10 0 0 0-14-12 18 18 0 0 0-34 0 12 12 0 0 0-22 12z" fill="#e3cdb0"/>${town('#4c333a', '#dcb877')}`),
};
