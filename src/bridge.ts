import type { SubscriptionPage } from "./subscription-list";
import type { PageChannel } from "./youtube-data";

export type Destination =
  | { kind: "group"; view: string }
  | { kind: "import" }
  | { kind: "channel"; id: string }
  | { kind: "video"; id: string };

interface Questions {
  channel: { ask: null; answer: PageChannel | null };
  subscriptions: { ask: null; answer: SubscriptionPage };
  go: { ask: Destination; answer: boolean };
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
