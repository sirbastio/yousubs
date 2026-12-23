const icon = (path: string) => () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const ViewsIcon = icon(
  "M5 4.623v14.755a1.5 1.5 0 0 0 2.261 1.294l12.766-7.51L22 12.002l-1.973-1.162L7.26 3.33A1.5 1.5 0 0 0 5 4.623Zm2 13.88V5.497L18.056 12 7 18.503Z",
);
export const ShortsIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path
      fill="#f03"
      d="m19.45 3.88c1.12 1.82.48 4.15-1.42 5.22l-1.32.74.94.41c1.36.58 2.27 1.85 2.35 3.27.08 1.43-.68 2.77-1.97 3.49l-8 4.47c-1.91 1.06-4.35.46-5.48-1.35-1.12-1.82-.48-4.15 1.42-5.22l1.33-.74-.94-.41c-1.36-.58-2.27-1.85-2.35-3.27-.08-1.43.68-2.77 1.97-3.49l8-4.47c1.91-1.06 4.35-.46 5.48 1.35Z"
    />
    <path fill="#fff" d="m10 15 5-3-5-3v6Z" />
  </svg>
);
export const FolderIcon = icon("M10.2 5.5 12 7.3h8.5v11.2h-17v-13h6.7M10.8 4H2v16h20V5.8h-9.4L10.8 4Z");
export const GroupsIcon = icon(
  "M4 4h7v7H4V4Zm1.5 1.5v4h4v-4h-4ZM13 4h7v7h-7V4Zm1.5 1.5v4h4v-4h-4ZM4 13h7v7H4v-7Zm1.5 1.5v4h4v-4h-4ZM13 13h7v7h-7v-7Zm1.5 1.5v4h4v-4h-4Z",
);
export const ChevronIcon = icon(
  "M5.293 15.207a1 1 0 0 0 1.414 0L12 9.914l5.293 5.293a1 1 0 1 0 1.414-1.414L12 7.086l-6.707 6.707a1 1 0 0 0 0 1.414Z",
);
export const PlusIcon = icon("M20 12.75h-7.25V20h-1.5v-7.25H4v-1.5h7.25V4h1.5v7.25H20v1.5Z");
export const MoreIcon = icon(
  "M12 16.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0-6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm0-6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z",
);
export const InfoIcon = icon(
  "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 1.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM11.25 11h1.5v6h-1.5v-6Zm0-4h1.5v1.5h-1.5V7Z",
);
export const CheckIcon = icon("m9.2 18.3-5.7-5.7 1.06-1.06L9.2 16.18 19.44 5.94 20.5 7 9.2 18.3Z");
export const SearchIcon = icon(
  "M10.5 3a7.5 7.5 0 0 1 5.92 12.1l4.61 4.62-1.06 1.06-4.62-4.61A7.5 7.5 0 1 1 10.5 3Zm0 1.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z",
);
export const CloseIcon = icon("m12 10.94 6.47-6.47 1.06 1.06L13.06 12l6.47 6.47-1.06 1.06L12 13.06l-6.47 6.47-1.06-1.06L10.94 12 4.47 5.53l1.06-1.06L12 10.94Z");
export const InactiveIcon = () => (
  <svg viewBox="0 -960 960 960" width="24" height="24" fill="currentColor" aria-hidden="true">
    <path d="M484-80q-84 0-157.5-32t-128-86.5Q144-253 112-326.5T80-484q0-146 93-257.5T410-880q-18 98 11 192.63 29 94.64 100 165.74 71 71.1 165.5 100.14Q781-392.45 880-410.47q-26 144.2-138 237.34Q630-80 484-80Zm0-60q100 0 182-57t132-145q-90-8-173-41.5T478.5-480Q415-543 382-625.5T341-797q-88 48-144.5 130.5T140-484q0 143.33 100.33 243.67Q340.67-140 484-140Z" />
  </svg>
);
