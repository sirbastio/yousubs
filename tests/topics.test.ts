import { describe, expect, test } from "vitest";
import { topics } from "../src/topic-words";
import { LIKELY, groupOn, guessTopic, guessTopics } from "../src/topics";
import { drawings } from "../src/ui/icon-drawings";

// Written from memory, as a stand-in for what YouTube says about these channels.
const samples: [topic: string | null, name: string, description?: string, ...titles: string[]][] = [
  ["Gaming", "GameSpot", "GameSpot is the world's largest source for PS5, Xbox Series X and Nintendo Switch games."],
  ["Gaming", "Dream", "we live in a time, where minecraft youtubers are cool", "Minecraft Speedrunner VS 5 Hunters"],
  ["Gaming", "HikakinGames", "ゲーム実況チャンネルです。毎日動画をアップしています。"],
  ["Music", "NPR Music"],
  ["Music", "Free Kitten - Topic", "Free Kitten is an American alternative rock band."],
  ["Films", "CinemaSins", "CinemaSins is a channel devoted to pointing out movie sins."],
  ["Tech", "Linus Tech Tips"],
  ["Tech", "TechLinked"],
  ["Tech", "Marques Brownlee", undefined, "iPhone 17 Pro Review", "The Best Smartphone", "Samsung Galaxy S25 Ultra"],
  ["Tech", "Wylsacom", "Техника, гаджеты, новости технологий."],
  ["Coding", "The Coding Train"],
  ["News", "BBC News"],
  ["News", "tagesschau"],
  ["Sport", "Tennis Channel"],
  ["Motorsport", "FORMULA 1"],
  ["Cooking", "Preppy Kitchen"],
  ["Cooking", "De mi Rancho a Tu Cocina"],
  ["Cooking", "Nefis Yemek Tarifleri"],
  ["Cooking", "Kohei Kitchen こうへいキッチン", "簡単レシピを紹介する料理チャンネル。"],
  ["Travel", "Rick Steves' Europe", "Travel guides to Europe.", "Travel Skills: Packing Light"],
  ["Gardening", "Garden Answer"],
  ["Cycling", "Global Cycling Network"],
  ["Anime", "Gigguk", "Anime reviews and rants.", "How to Anime", "Attack on Titan Explained"],
  ["Coding", "Turbo Guard", "WordPress malware scanner + SEO spam cleanup.", "12 Steps to Lock Down Your WordPress Site"],
  ["Comedy", "LICENSE vol Channel", "お笑いコンビ・ライセンスの公式YouTubeチャンネルです。", "【漫才ツアー】ルミネ公演奈良公演詳細発表"],
  ["Gaming", "Jumbo Studio", undefined, "Grand Theft Auto 6 | Gameplay", "Grand Theft Auto 6 | Outfit for Lucia", "Grand Theft Auto 6 | Double Kill"],
  ["Kids", "Milky Way Lullabies", undefined, "Goodnight Planet Earth Lullaby", "Musical Notes Lullaby"],
  ["Money", "Barry's Economics"],
  // As YouTube had them in December 2026.
  [
    "AI",
    "David Ondrej",
    "The greatest danger is not that our aim is too high and we miss it, but that it is too low and we reach it.",
    "Which AI agent is the best?",
    "Was it luck or skill that Anthropic won at coding?",
    "This DeepSeek v4.1 is powerful and uncensored, let's run it",
    "My Agentic Engineering Workflow (after 15,700 sessions)",
    "Everything Is Getting Hacked (it's over)",
  ],
  [
    "Maths",
    "3Blue1Brown",
    "Videos here cover a variety of topics in math, or adjacent fields like physics and CS.",
    "The three fruits puzzle",
    "16 ants on a circle",
    "How (and why) to take a logarithm of an image",
    "The lattice bacteria puzzle",
  ],
  ["Design", "Figma Friday", "UI design and typography, every week."],
  ["Law", "The Courtroom", "A lawyer explains.", "Lawyer reacts to a trial", "What a judge can do", "Can you be sued?"],
  ["Philosophy", "Slow Thoughts", "Stoicism and philosophy for everyday life."],
  [
    "Gaming",
    "Ludwig",
    "if ur reading this please click subscribe :)",
    "Speedrunning Until I Beat Krillion",
    "GTA 6 Bingo is Surprisingly Intense",
    "They Were Too Dumb For My Game Show",
    "Escaping Max Stars in Every GTA",
    "Giving Chat $10,000 To Decorate My Friend's Apartment",
    "If Chat Beats Me I Give Them All My Money",
    "I Accidentally Won a Minecraft Tournament",
    "I Got Married",
    "I Played Every Roblox Knockoff To Answer This Question",
    "I Forced my Lovers to Compete in my Gameshow",
    "How I Accidentally Became a Chinese Movie Star",
    "I've Avoided This Pokémon Challenge for 10 Years",
    "The Worst Haircut of My Life",
  ],
  [
    "Music",
    "Nana Harp",
    "ゲーム音楽を中心に、好きな曲をいろいろとハープで演奏します！",
    "ZELDA Ocarina of Time Harp Medley (Expanded)",
    "ハープで原神メインテーマ Genshin Impact - Main Theme- Harp Cover",
    "Pokémon Medley on Harp (Gen 1, Relaxing)",
    "Gerudo Valley-Harp Cover (The Legend of Zelda)",
    "Schala's Theme -Chrono Trigger- Harp cover",
  ],
  [null, "MrBeast", "SUBSCRIBE FOR A COOKIE!", "$1 vs $1,000,000 Hotel Room!", "Last To Leave Circle Wins $500,000"],
  [null, "Sarah and Tom", "Just our little life. New videos on Sundays!", "we bought a house", "baby update"],
  [null, "Good Mythical Morning", undefined, "Will It Taco? Taste Test", "Guess That Celebrity", "We Try Weird Gadgets"],
  [null, "Rachel Cook"],
  [null, "Christian Ford"],
  [null, "Casey Neistat"],
  [null, "はじめしゃちょー（hajime）", "いろんなことをします。"],
];

describe("guessing a channel's topic", () => {
  test.each(samples)("%s: %s", (topic, name, description, ...titles) => {
    expect(guessTopic({ name, description, titles })?.name ?? null).toBe(topic);
  });

  test("two topics that are equally likely are no guess", () => {
    expect(guessTopic({ name: "Cooking with Dog" })).toBeNull();
  });

  test("a channel can fit several topics, likeliest first", () => {
    const names = guessTopics({ name: "Chess Music Channel", description: "Learn chess openings and chess traps." }).map(
      ({ name }) => name,
    );
    expect(names).toEqual(["Chess", "Music"]);
  });

  test("a word inside another word doesn't count", () => {
    expect(guessTopic({ name: "Carsten Newsome" })).toBeNull();
  });

  // A name can be a joke, so a word like this has to be checked against the videos.
  test("Programmer in a name doesn't settle that a channel is about coding", () => {
    const name = "SethTheProgrammer";
    const titles = [
      "Could Light Yagami beat Aizen at Chess?",
      "The Phantom Troupe vs Royal Guard Is NOT Close",
      "Goku VS The Almighty | The Honest Truth",
      "Could The 4th Hokage Handle The 4th Great Ninja War?",
      "How Strong Is Ultra Instinct Moro?",
      "The Strength of Vegeta",
      "Gojo VS Jinwoo",
      "Could Kratos Defeat Elden Ring? (In Lore)",
    ];
    expect(guessTopic({ name })).toBeNull();
    expect(guessTopics({ name, titles }).map((topic) => topic.name)).toEqual(["Anime"]);
    expect(guessTopic({ name, titles: ["Learn Python", "CSS in 10 minutes", "My setup"] })?.name).toBe("Coding");
  });

  test("one video on a topic isn't enough", () => {
    expect(guessTopic({ name: "Emma", titles: ["my chess game", "a day out", "hello"] })).toBeNull();
  });

  test("every topic has an icon that exists", () => {
    for (const { icon } of topics) expect(drawings).toHaveProperty(icon);
  });
});

describe("the looser guesses for the Group menu", () => {
  const likely = (evidence: Parameters<typeof guessTopics>[0]) => guessTopics(evidence, LIKELY).map(({ name }) => name);

  test("a channel on AI and coding gets both", () => {
    const titles = [
      "Someone Built Claude Code, but for Hacking",
      "Programming Languages Are Dying Because of AI",
      "Windows Just Got an Open-Source Nvidia Driver",
      "Run an army of coding agents",
      "OpenAI and Anthropic Won't Say What They Found",
      "Skydive's $100 Price Just Got Awkward",
    ];
    expect(likely({ name: "Better Stack", titles }).slice(0, 2).sort()).toEqual(["AI", "Coding"]);
  });

  test("games by name are gaming", () => {
    const titles = [
      "SIDEMEN AMONG US DOOMSDAY",
      "THE SIDEMEN CHRISTMAS QUIZ",
      "SIDEMEN GTA V BINGO",
      "SIDEMEN GARTIC PHONE IS BACK!!!",
      "WE LET YOUTUBERS CONTROL SIDEMEN GEOGUESSR",
      "SIDEMEN EXTREME BEER PONG",
    ];
    expect(likely({ name: "MoreSidemen", titles })[0]).toBe("Gaming");
  });

  test("a varied channel gets each thing it does, by its titles and tags", () => {
    const titles = [
      "I Played The Best Player In Prison 1v1 Basketball!",
      "NBA Skills Challenge",
      "2V2 BASKETBALL vs LOS!",
      "STEAK COOKOFF BATTLE WITH MY FAMILY!",
      "Hitting Bench Press PR",
      "Will You Marry Me?",
    ];
    const names = likely({ name: "CashNasty", tags: 'Food Fitness Cooking Challenges "1v1 basketball"', titles });
    expect(names).toEqual(expect.arrayContaining(["Basketball", "Cooking", "Fitness", "Entertainment"]));
  });
});

describe("finding the group a topic already has", () => {
  const topic = (wanted: string) => topics.find(({ name }) => name === wanted)!;
  const found = (wanted: string, ...groups: [name: string, icon?: string][]) =>
    groupOn(
      groups.map(([name, icon]) => ({ id: name, name, ...(icon && { icon }) })),
      topic(wanted),
    )?.name;

  test("by its name, or another word for it", () => {
    expect(found("Gaming", ["Music"], ["gaming "])).toBe("gaming ");
    expect(found("Cooking", ["Food & recipes"])).toBe("Food & recipes");
    expect(found("Music", ["Mi música"])).toBe("Mi música");
    expect(found("Gaming", ["My games"], ["Gaming"])).toBe("Gaming");
  });

  test("by its icon when the name says nothing", () => {
    expect(found("Cooking", ["Sunday", "cooking"])).toBe("Sunday");
    expect(found("Aviation", ["Holidays", "travel"])).toBeUndefined();
  });

  test("not a group on part of the topic, or on two topics", () => {
    expect(found("Sport", ["Football", "sport"])).toBeUndefined();
    expect(found("Gaming", ["Minecraft"])).toBeUndefined();
    expect(found("Cooking", ["Food and travel", "cooking"])).toBeUndefined();
  });
});
