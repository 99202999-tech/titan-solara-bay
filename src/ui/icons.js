// Small stroked icons, all drawn on a 24 x 24 grid.
const paths={
 radio:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M4 7 19 2M5 11H19"/><circle cx="7" cy="16" r="2"/><path d="M13 15H19M13 18H19"/>',
 play:'<path d="M5 3.8Q5 2 6.8 3L21 11Q22.5 12 21 13L6.8 21Q5 22 5 20Z" fill="currentColor" stroke="none"/>',
 cube:'M12 2 21 7 21 17 12 22 3 17 3 7ZM3 7 12 12 21 7M12 12V22M7.5 4.5 16.5 9.5',
 settings:'<circle cx="12" cy="12" r="3.55"/><path d="M10 2H14L14.7 4.7 17.1 6 19.8 5.2 22 8.8 20 10.8V13.3L22 15.3 19.8 19 17.1 18 14.7 19.4 14 22H10L9.3 19.4 6.9 18 4.2 19 2 15.3 4 13.3 4 10.8 2 8.8 4.2 5.2 6.9 6 9.3 4.7Z"/>',
 credits:'<circle cx="12" cy="12" r="9.4"/><path d="M11 11H12.5V16.6M11 16.6H14M12 7.5H12.03" stroke-width="2.5"/>',
 volume:'M3 9H7L12 4V20L7 15H3ZM15.5 8Q19.5 12 15.5 16M18.5 4.5Q25 12 18.5 19.5',
 muted:'M3 9H7L12 4V20L7 15H3ZM16 9 22 15M16 15 22 9',
 fullscreen:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 minimize:'M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3',
 close:'M5 5 19 19M19 5 5 19',
 check:'M3.5 12 9 18 20 6',
 pause:'M7 4V20M17 4V20',
 pin:'<path d="M12 22Q4 14 4 10a8 8 0 0 1 16 0q0 4-8 12Z"/><circle cx="12" cy="10" r="2.8"/>',
 map:'M2 5 9 2 15 5 22 2 22 19 15 22 9 19 2 22ZM9 2V19M15 5V22',
 flag:'M4 22V3M4 4Q8 1 13 3.5T21 3V14Q17 16.5 13 14T4 14',
 garage:'M2 21V8L12 2 22 8V21M6 21V10H18V21M6 13H18M6 17H18',
 car:'<path d="M3 12 5.5 6Q6 5 8 5H16Q18 5 18.5 6L21 12V18H3ZM3 12H21M5 18V20M19 18V20M6 15H8M16 15H18M4 10H2M20 10H22"/>',
 star:'<path d="M12 2 15 8.5 22 9.3 17 14.3 18.3 21 12 17.5 5.7 21 7 14.3 2 9.3 9 8.5Z" fill="currentColor"/>',
 clock:'<circle cx="12" cy="12" r="9.4"/><path d="M12 6V12L16 14"/>',
 sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2V4M12 20V22M2 12H4M20 12H22M5 5 6.4 6.4M17.6 17.6 19 19M19 5 17.6 6.4M6.4 17.6 5 19"/>',
 moon:'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12Z',
 rain:'M6 15a4.5 4.5 0 0 1 0-9 6 6 0 0 1 11.6 1A4 4 0 0 1 18 15H6ZM9 18 7 21M15 18 13 21',
 camera:'<path d="M2 7H7L9 4H15L17 7H22V20H2Z"/><circle cx="12" cy="13" r="4"/>',
 tools:'M21 4 17 8 14 5 17 2Q10 1 10 8L10.4 10 3 17Q1 19 3 21T7 21L14 13Q23 14 21 4Z',
 trophy:'M6 3H18V9Q18 14 12 16Q6 14 6 9ZM6 5H2Q2 12 8 12M18 5H22Q22 12 16 12M12 16V21M7 21H17',
 home:'M2 11 12 2 22 11M5 8V21H10V14H14V21H19V8',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21V19Q4 14 12 14T20 19V21Z"/>',
 case:'M3 7H21V20H3ZM8 7V4H16V7M3 12H21M11 12V14H13V12',
 book:'M12 5Q8 2 2 4V20Q8 18 12 21Q16 18 22 20V4Q16 2 12 5V21',
 money:'<circle cx="12" cy="12" r="9.5"/><path d="M15.5 8Q15 6.7 12 6.7Q8.7 6.7 8.7 9Q8.7 11 12 12T15.3 15Q15.3 17.3 12 17.3Q9 17.3 8.5 16M12 5V19"/>',
 shield:'M12 2 21 5V11C21 17 16 20 12 22C8 20 3 17 3 11V5Z',
 save:'M3 3H17L21 7V21H3ZM8 3V9H15V3M7 21V14H17V21',
 keyboard:'M2 5H22V19H2ZM5 9H6M9 9H10M13 9H14M17 9H18M5 12H6M9 12H10M13 12H14M17 12H18M8 15H16',
 monitor:'M2 4H22V17H2ZM12 17V21M7 21H17',
 spark:'M14 2 4 14H11L10 22 20 9H13Z',
 exit:'M10 3H4V21H10M14 7 19 12 14 17M8 12H19',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9q0-2.2 3-2.2T15 9q0 1.5-2 2.5Q12 12 12 14M12 17H12.01"/>'
}
export function icon(name,extra=''){
 const d=paths[name]||paths.help
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icon '+extra+'">'+(d.startsWith('<')?d:'<path d="'+d+'"/>')+'</svg>'
}
