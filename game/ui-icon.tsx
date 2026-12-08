const paths = {
  maximize: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  minimize: 'M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
  sprout: 'M12 21v-8m0 0C7 13 4 10 4 5c5 0 8 3 8 8Zm0 4c0-5 3-8 8-8 0 5-3 8-8 8Z',
  retry: 'M4 11a8 8 0 1 1 2 6M4 5v6h6',
  sound: 'M3 9h4l5-4v14l-5-4H3V9Zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3V9Zm13 1 5 5m0-5-5 5',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z',
  close: 'm6 6 12 12M6 18 18 6',
  exit: 'M13 4H5v16h8m3-12 4 4-4 4m-7-4h11',
  back: 'm14 6-6 6 6 6',
  settings: 'm9.7 2-.6 2.5-1.6.9L5 4.8 2.7 8.7l1.9 1.8v2.9l-1.9 1.8L5 19.2l2.5-.6 1.6.9.6 2.5h4.6l.6-2.5 1.6-.9 2.5.6 2.3-4-1.9-1.8v-2.9l1.9-1.8L19 4.8l-2.5.6-1.6-.9-.6-2.5z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-5a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-5h.01',
  medal: 'm8 13-2 8 6-3 6 3-2-8M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-8l1-8Z',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 4h.01',
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
