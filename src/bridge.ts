import type { ListedCard, PageChannel } from "./youtube-data";

interface GroupDestination {
  kind: "group";
  view: string;
}

interface YouTubeDestination {
  kind: "channel" | "video" | "short";
  id: string;
}

export type Destination = GroupDestination | YouTubeDestination;

interface Visitor {
  account: string | null;
  sidebar: string[];
}

interface PlayRequest {
  id: string;
  isShort: boolean;
}

interface MenuRequest {
  id: string;
  // Without a menu, YouTube looks for the video on its own page.
  menu?: unknown;
}

interface BrowseRequest {
  token: string;
  // YouTube's answer comes later, as an event with this name.
  reply: string;
}

// The toolbar popup sends this to the YouTube tab in front.
export interface OpenGroupMessage {
  open: string;
}

interface Question<Ask, Answer> {
  ask: Ask;
  answer: Answer;
}

interface Questions {
  channels: Question<null, PageChannel[]>;
  visitor: Question<null, Visitor>;
  go: Question<Destination, boolean>;
  selectSubscriptions: Question<boolean, null>;
  unsubscribe: Question<string, boolean>;
  listed: Question<null, ListedCard[]>;
  play: Question<PlayRequest, "playing" | "unknown" | "off">;
  stop: Question<null, null>;
  loading: Question<boolean, null>;
  menu: Question<MenuRequest, boolean>;
  browse: Question<BrowseRequest, boolean>;
}

type Answers = { [Q in keyof Questions]: (ask: Questions[Q]["ask"]) => Questions[Q]["answer"] };

// Sent when YouTube has ended a subscription, whichever button was pressed.
export const UNSUBSCRIBED = "yousubs:unsubscribed";

const ASK = "yousubs:ask";
const ANSWER = "yousubs:answer";

export function answerQuestions(answers: Answers): void {
  document.addEventListener(ASK, (event) => {
    const { question, ask } = JSON.parse((event as CustomEvent<string>).detail);
    const answer = answers[question as keyof Answers](ask as never);
    document.dispatchEvent(new CustomEvent(ANSWER, { detail: JSON.stringify(answer) }));
  });
}

export function askYouTube<Q extends keyof Questions>(
  question: Q,
  ask: Questions[Q]["ask"],
): Questions[Q]["answer"] | undefined {
  let answer: Questions[Q]["answer"] | undefined;
  const listen = (event: Event) => {
    answer = JSON.parse((event as CustomEvent<string>).detail);
  };
  document.addEventListener(ANSWER, listen);
  document.dispatchEvent(new CustomEvent(ASK, { detail: JSON.stringify({ question, ask }) }));
  document.removeEventListener(ANSWER, listen);
  return answer;
}

const LONGEST_REPLY = 15_000;

// Asks YouTube for the next part of one of its lists. YouTube's own code sends the request, so it signs in by itself.
export function browseYouTube(token: string): Promise<unknown> {
  const reply = `yousubs:browse:${crypto.randomUUID()}`;
  return new Promise((resolve) => {
    const finish = (answer: unknown) => {
      clearTimeout(tooLong);
      document.removeEventListener(reply, listen);
      resolve(answer);
    };
    const listen = (event: Event) => finish(JSON.parse((event as CustomEvent<string>).detail));
    const tooLong = setTimeout(() => finish(null), LONGEST_REPLY);
    document.addEventListener(reply, listen);
    if (!askYouTube("browse", { token, reply })) finish(null);
  });
}
