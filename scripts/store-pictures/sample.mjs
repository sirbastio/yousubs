import { picture } from "./drawings.mjs";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const channelId = (n) => `UCsample${String(n).padStart(16, "0")}`;

// Invented channels. Icons are keys from src/ui/icon-drawings.ts.
export const groups = [
  { id: "cooking", name: "Cooking", icon: "cooking", channels: ["Slow Sunday Kitchen", "Crumb & Crust", "Noodle Theory", "One Pan Nights", "Tiny Oven Club"] },
  { id: "science", name: "Science", icon: "science", channels: ["Curious Orbit", "Lab Coat Diaries", "Plain Physics", "Deep Field Notes"] },
  { id: "gaming", name: "Gaming", icon: "gaming", channels: ["Pixel Harbour", "Co-op Couch", "Speedrun Shed"] },
  { id: "music", name: "Music", icon: "music", channels: ["Bedroom Synths", "Six String Stories", "Vinyl Hour", "Loop Garden", "Backline"] },
  { id: "travel", name: "Travel", icon: "travel", channels: ["Night Train Notes", "Window Seat", "Two Backpacks"] },
  { id: "diy", name: "DIY", icon: "diy", channels: ["Workbench Weekly", "Sawdust & Sons", "Fix It Fern", "The Spare Room"] },
];
const ungrouped = ["Quiet Trails", "Paper Lantern Films", "Morning Mile", "Chess Before Bed", "Garden in a Box", "Retro Repair Bay", "City on Foot", "Long Way Home"];

const colours = ["#e4572e", "#2e86ab", "#7b2d8b", "#1b998b", "#d1495b", "#3d5a80", "#c77d00", "#4f772d"];
const all = [...groups.flatMap((group) => group.channels.map((name) => ({ name, group: group.id }))), ...ungrouped.map((name) => ({ name, group: null }))];
export const channels = all.map((channel, n) => ({ ...channel, id: channelId(n), avatar: `https://yt3.ggpht.com/sample/${n}` }));

export function avatar(n) {
  const name = channels[n].name;
  const letters = name.replace("The ", "").split(/[\s-]+/).filter((word) => /^\w/.test(word)).slice(0, 2).map((word) => word[0].toUpperCase()).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="176"><rect width="176" height="176" fill="${colours[n % colours.length]}"/><text x="88" y="115" text-anchor="middle" font-family="Roboto, Inter, sans-serif" font-weight="700" font-size="76" fill="#fff">${letters}</text></svg>`;
}

const video = (id, channel, title, hours, views, length, look, percent = 0) => ({ id, channel: channelId(channel), title, published: Date.now() - hours * HOUR, views, length, look, percent, isShort: false });
const short = (id, channel, title, hours, views, look) => ({ id, channel: channelId(channel), title, published: Date.now() - hours * HOUR, views, look, isShort: true });

export const videos = [
  video("v-ramen", 2, "Proper ramen at home, without the 12-hour broth", 3, 48_000, "14:22", ["ramen", "#264653", "RAMEN|AT HOME"]),
  video("v-bread", 1, "The no-knead loaf I bake every single week", 9, 126_000, "9:48", ["bread", "#6a4c93", "NO|KNEAD"], 62),
  video("v-eggs", 3, "5 egg dinners for when you can't be bothered", 26, 311_000, "11:05", ["eggs", "#f77f00", "5 EGG|DINNERS"]),
  video("v-pizza", 4, "Pizza in a tiny oven: what actually works", 2 * 24, 89_000, "17:31", ["pizza", "#1d3557", "TINY|PIZZA"], 35),
  video("v-pancakes", 0, "Fluffy pancakes, slowly", 3 * 24, 204_000, "8:12", ["pancakes", "#118ab2", "EXTRA|FLUFFY"]),
  video("v-tomatoes", 3, "Stop putting your tomatoes in the fridge", 4 * 24, 540_000, "6:40", ["tomatoes", "#2a9d8f", "NOT IN|FRIDGE"]),
  video("v-sushi", 2, "Learning to make nigiri in one weekend", 5 * 24, 77_000, "21:09", ["sushi", "#8338ec", "ONE|WEEKEND"]),
  video("v-cake", 4, "A layer cake that forgives you", 6 * 24, 152_000, "13:57", ["cake", "#3a86ff", "EASY|CAKE"]),
  short("s-lemon", 3, "Juice a lemon without cutting it", 5, 1_200_000, ["lemon", "#e76f51"]),
  short("s-coffee", 0, "My first latte heart", 20, 640_000, ["coffee", "#264653"]),
  short("s-eggs", 3, "Crispy edges, soft middle", 30, 2_300_000, ["eggs", "#d62839"]),
  short("s-sushi", 2, "Three cuts for nigiri", 40, 410_000, ["sushi", "#118ab2"]),
  short("s-pancakes", 0, "The pancake flip", 50, 870_000, ["pancakes", "#7b2cbf"]),
  ...channels.slice(5).map((channel, n) => ({ id: `o-${n}`, channel: channel.id, title: `${channel.name}: latest`, published: Date.now() - (n + 2) * DAY, views: 20_000 + n * 3100, length: "10:00", look: ["coffee", colours[n % 8]], percent: 0, isShort: false })),
];

export function thumbnail(id, tall) {
  const [name, background, label] = videos.find((item) => item.id === id).look;
  return picture(name, background, { tall, label });
}
