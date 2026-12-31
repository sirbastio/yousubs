import type { ListedCard, PageChannel } from "./youtube-data";

export type Destination =
  | { kind: "group"; view: string }
  | { kind: "channel"; id: string }
  | { kind: "video"; id: string }
  | { kind: "short"; id: string };

interface Questions {
  channels: { ask: null; answer: PageChannel[] };
  visitor: { ask: null; answer: { account: string | null; sidebar: string[] } };
  go: { ask: Destination; answer: boolean };
  selectSubscriptions: { ask: boolean; answer: null };
  unsubscribe: { ask: string; answer: boolean };
  listed: { ask: null; answer: ListedCard[] };
  play: { ask: { id: string; isShort: boolean }; answer: "playing" | "unknown" | "off" };
  stop: { ask: null; answer: null };
  loading: { ask: boolean; answer: null };
  // Without a menu, YouTube looks for the video on its own page.
  menu: { ask: { id: string; menu?: unknown }; answer: boolean };
}

export type Answers = { [Q in keyof Questions]: (ask: Questions[Q]["ask"]) => Questions[Q]["answer"] };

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
