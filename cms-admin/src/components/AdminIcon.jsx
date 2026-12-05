const paths = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  projects: 'M3 7h7l2 2h9v11H3z M3 7V4h7l2 3',
  content: 'M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6',
  image: 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M16 8h.1',
  templates: 'M3 4h18v16H3z M3 9h18 M10 9v11',
  review: 'M5 4h14v16H5z M8 12l3 3 5-6',
  publish: 'M12 21V4 M6 10l6-6 6 6 M4 20h16',
  archive: 'M4 8h16v12H4z M3 4h18v4H3z M9 12h6',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M22 21v-2a4 4 0 0 0-3-4',
  trend: 'M3 4v16h18 M6 15l5-5 4 3 6-7',
  target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M12 12l8-8',
  up: 'M12 20V5 M6 11l6-6 6 6',
  down: 'M12 4v15 M6 13l6 6 6-6',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 10v7 M14 10v7',
  undo: 'M9 5l-5 5 5 5 M4 10h10a5 5 0 0 1 5 5v4',
  redo: 'M15 5l5 5-5 5 M20 10H10a5 5 0 0 0-5 5v4',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
}

export function AdminIcon({ name }) {
  return <svg aria-hidden="true" className="admin-icon" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
}
