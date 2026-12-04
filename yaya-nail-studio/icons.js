const paths={
flower:'<path d="M12 10C4-2-1 13 8 13c-11 5 2 13 5 4 5 11 13-2 4-5 12-4 0-14-4-5Z"/><circle cx="12" cy="12" r="2"/>',
shop:'<path d="m3 9 2-5h14l2 5M4 10v10h16V10M2.8 9c0 3.5 4.6 3.5 4.6 0 0 3.5 4.6 3.5 4.6 0 0 3.5 4.6 3.5 4.6 0 0 3.5 4.6 3.5 4.6 0M8 20v-5h5v5"/>',
brush:'<path d="M14 13 20 5c2-3-1-4-3-2l-7 8m4 2-4-2-3 4 4 2zM9 16c-5-1-3 4-7 5 7 2 10-1 7-5Z"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 2v.1"/>',
note:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h5"/>',
palette:'<path d="M21 11c0-5-5-9-10-8C4 4 1 10 4 16c2 4 9 7 10 3 0-2-3-3-1-5 2-2 7 2 8-3Z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16" cy="8" r="1"/>',
spark:'<path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>',
camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
undo:'<path d="m8 5-5 5 5 5M4 10h9c8 0 8 10 0 10"/>',
check:'<path d="m4 12 5 5L20 6"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',
bottle:'<path d="M9 3h6v7l3 2v8H6v-8l3-2zm0 7h6"/>'
}
export function icon(key,size=20){return '<svg aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>'}

