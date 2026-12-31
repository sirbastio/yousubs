import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";
import { askYouTube } from "../bridge";
import type { Video } from "../feed";
import { fetchPublicPage } from "../public-pages";
import { type CardColours, type HoverLook, hoverLooks } from "../youtube-data";

const BEFORE_PLAYING = 100;
const PLAYER = "[data-ytd-video-preview-hit-box]";

const looks = new Map<string, Promise<Record<string, HoverLook>>>();

function hoverLook({ id, channel }: Video): Promise<HoverLook | undefined> {
  const known = looks.get(channel.id) ?? fetchPublicPage(`/channel/${channel.id}/videos`).then(hoverLooks);
  looks.set(channel.id, known);
  known.catch(() => looks.delete(channel.id));
  return known.then((found) => found[id]);
}

const isOverMenu = (event: Event): boolean =>
  event.composedPath().some((target) => target instanceof Element && target.matches(".video-menu"));

function useHovered(card: RefObject<HTMLElement | null>): boolean {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const element = card.current!;
    // Moves between two cards are only seen inside the shadow root, and moves onto YouTube's player only outside of it.
    const places = [element.getRootNode(), document];
    let waiting = 0;
    let inside = false;
    const stop = () => {
      inside = false;
      clearTimeout(waiting);
      for (const place of places) place.removeEventListener("pointerover", moved, true);
      document.documentElement.removeEventListener("pointerleave", stop);
      setHovered(false);
    };
    // YouTube's player lies over the card, outside of it.
    const moved = (event: Event) => {
      const stays = (target: EventTarget) => target === element || (target instanceof Element && target.matches(PLAYER));
      if (isOverMenu(event) || !event.composedPath().some(stays)) stop();
    };
    const enter = (event: PointerEvent) => {
      if (inside || isOverMenu(event) || event.pointerType !== "mouse" || event.buttons > 0) return;
      inside = true;
      waiting = window.setTimeout(() => setHovered(true), BEFORE_PLAYING);
      for (const place of places) place.addEventListener("pointerover", moved, true);
      document.documentElement.addEventListener("pointerleave", stop);
    };
    element.addEventListener("pointerover", enter);
    return () => {
      element.removeEventListener("pointerover", enter);
      stop();
    };
  }, []);
  return hovered;
}

interface Props {
  video: Video;
  card: RefObject<HTMLElement | null>;
  onColours?: (colours: CardColours) => void;
}

export function HoverPreview({ video, card, onColours }: Props) {
  const hovered = useHovered(card);
  const [picture, setPicture] = useState<string | null>(null);
  useEffect(() => {
    if (!hovered) return;
    const root = card.current!.getRootNode();
    if (!(root instanceof ShadowRoot)) return;
    let left = false;
    // YouTube places its player over an element that it can only find outside of the shadow root.
    const place = document.createElement("div");
    place.slot = "preview";
    root.host.append(place);
    const answer = askYouTube("play", { id: video.id, isShort: video.isShort });
    if (answer === "unknown" && !video.isShort) {
      hoverLook(video).then(
        (found) => {
          if (left) return;
          setPicture(found?.moving ?? null);
          if (found?.colours) onColours?.(found.colours);
        },
        () => {},
      );
    }
    return () => {
      left = true;
      if (answer === "playing") askYouTube("stop", null);
      place.remove();
      setPicture(null);
    };
  }, [hovered, video.id]);
  if (!hovered) return null;
  return (
    <>
      <slot name="preview" />
      {picture && <img class="moving" src={picture} alt="" />}
    </>
  );
}
