import { useState } from "preact/hooks";

const MISSING_PICTURE_WIDTH = 120;
const upright = ["oar2", "hq720"];
const wide = ["hq720", "mqdefault"];

interface Props {
  id: string;
  isShort: boolean;
}

export function Thumbnail({ id, isShort }: Props) {
  const [missing, setMissing] = useState(false);
  const [best, fallback] = isShort ? upright : wide;
  return (
    <img
      src={`https://i.ytimg.com/vi/${id}/${missing ? fallback : best}.jpg`}
      alt=""
      loading="lazy"
      onLoad={(event) => event.currentTarget.naturalWidth <= MISSING_PICTURE_WIDTH && setMissing(true)}
      onError={() => setMissing(true)}
    />
  );
}
