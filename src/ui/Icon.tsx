const paths = {
  uploads: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  attach: "m9 13 6-6a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9a5.7 5.7 0 0 1 8 8l-9 9",
  forms: "M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3",
  fill: "M4 20h4L21 7l-4-4L4 16zM14 6l4 4M12 20h8",
  tables: "M3 4h18v16H3zM3 9h18M3 15h18M10 9v11",
  export: "M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4",
  summary: "M3 4h18v16H3zM3 9h18M10 9v11",
  deadlines: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15l2 2 4-4",
  images: "M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M8 8h.1",
  compare: "M3 5h7v14H3zM14 5h7v14h-7z",
  vault: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  enter: "M20 5v10H4m5-5-5 5 5 5",
};
export function Icon({ name }: { name: string }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name as keyof typeof paths]}/>
  </svg>;
}