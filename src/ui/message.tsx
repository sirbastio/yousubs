import { useEffect, useRef } from "preact/hooks";
import { showMessage, useYouSubs } from "../state";

export function Message() {
  const { message } = useYouSubs();
  const toast = useRef<HTMLDivElement>(null);
  useEffect(() => {
    toast.current!.togglePopover(message !== null);
  }, [message]);
  return (
    <div ref={toast} popover="manual" class="toast" role="alert">
      {message?.text}
      {message?.undo && (
        <button type="button" class="text-button" onClick={message.undo}>
          Undo
        </button>
      )}
      <button type="button" class="text-button" onClick={() => showMessage(null)}>
        Dismiss
      </button>
    </div>
  );
}
