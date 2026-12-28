type IconName =
  | 'camera' | 'search' | 'book' | 'user' | 'plus' | 'x' | 'trash' | 'minus' | 'arrow-left'
  | 'download' | 'upload' | 'share' | 'check' | 'sparkles' | 'chevron-right' | 'image' | 'edit'
  | 'shield' | 'info' | 'heart' | 'refresh' | 'target' | 'sun';

const PATHS: Record<IconName, string> = {
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.6h6.6l1 1.6h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z"/><circle cx="12" cy="12.5" r="3.4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>',
  book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5v-16Z"/><path d="M5 21.5A2.5 2.5 0 0 1 7.5 19H19"/><path d="M9 7.5h6M9 11h4"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M4.5 7h15M9 7V4.8h6V7M7 7l.8 12.2h8.4L17 7M10 10.5v5.5M14 10.5v5.5"/>',
  minus: '<path d="M5 12h14"/>',
  'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  download: '<path d="M12 4v11M7.5 11.5 12 16l4.5-4.5M5 20h14"/>',
  upload: '<path d="M12 16V5M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  share: '<circle cx="18" cy="5.5" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="18.5" r="2.4"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 6.5"/>',
  sparkles: '<path d="m12 3 1.4 4.3L17.5 9l-4.1 1.7L12 15l-1.4-4.3L6.5 9l4.1-1.7L12 3ZM18.5 14.5l.7 2.2 2.2.8-2.2.8-.7 2.2-.7-2.2-2.2-.8 2.2-.8.7-2.2ZM5 14l.6 1.8 1.8.7-1.8.6L5 19l-.6-1.9-1.8-.6 1.8-.7L5 14Z"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 5-4.5 3.6 3 2.7-2.3 4.7 4"/>',
  edit: '<path d="m4 20 4.5-1L19 8.5 15.5 5 5 15.5 4 20ZM13.5 7l3.5 3.5"/>',
  shield: '<path d="M12 3.2 19 6v5.4c0 4.4-2.8 7.9-7 9.4-4.2-1.5-7-5-7-9.4V6l7-2.8Z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.7v.2"/>',
  heart: '<path d="M12 20s-7.2-4.4-7.2-9.4A4 4 0 0 1 12 8a4 4 0 0 1 7.2 2.6c0 5-7.2 9.4-7.2 9.4Z"/>',
  refresh: '<path d="M19.5 8.5A8 8 0 1 0 20 15M19.5 4v4.5H15"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
};

export function icon(name: IconName, className = ''): string {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}
