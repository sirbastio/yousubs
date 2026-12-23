import { useEffect, useState } from "preact/hooks";
import { shareLink } from "../addresses";
import { type Group, channelsIn } from "../library";
import { encodeGroup } from "../share";
import { showMessage, useYouSubs } from "../state";

const COPIED_TIME = 2000;

export function CopyLinkButton({ group }: { group: Group }) {
  const { library } = useYouSubs();
  const channels = channelsIn(library, group.id);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_TIME);
    return () => clearTimeout(timer);
  }, [copied]);
  if (channels.length === 0) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareLink(await encodeGroup({ ...group, channels })));
      setCopied(true);
    } catch {
      showMessage("Couldn't copy the link. Try again.");
    }
  };
  return (
    <button type="button" onClick={copy}>
      <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}
