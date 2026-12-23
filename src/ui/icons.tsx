const icon = (path: string) => () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const FolderIcon = icon("M10.2 5.5 12 7.3h8.5v11.2h-17v-13h6.7M10.8 4H2v16h20V5.8h-9.4L10.8 4Z");
export const PlusIcon = icon("M20 12.75h-7.25V20h-1.5v-7.25H4v-1.5h7.25V4h1.5v7.25H20v1.5Z");
export const MoreIcon = icon(
  "M12 16.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0-6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0-6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
);
export const ImportIcon = icon("M17 18v1.5H7V18h10Zm-.5-6.6-1.06-1.06-2.69 2.69V4h-1.5v9.03l-2.69-2.69L7.5 11.4l4.5 4.5 4.5-4.5Z");
export const CheckIcon = icon("m9.2 18.3-5.7-5.7 1.06-1.06L9.2 16.18 19.44 5.94 20.5 7 9.2 18.3Z");
