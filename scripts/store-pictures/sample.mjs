// Well-known channels, sorted the way someone might. Icons are keys from src/ui/icon-drawings.ts.
export const groups = [
  { id: "science", name: "Science", icon: "science", channels: { "UCHnyfMqiRRG1u-2MsSQLbXA": "Veritasium", "UCsXVk37bltHxD1rDPwtNM8Q": "Kurzgesagt – In a Nutshell", "UC6107grRI4m0o2-emgoDnAA": "SmarterEveryDay", "UCYO_jab_esuFRV4b17AJtAw": "3Blue1Brown", "UCoxcjq-8xIDTYp3uz647V5A": "Numberphile" } },
  { id: "tech", name: "Tech", icon: "tech", channels: { "UCBJycsmduvYEL83R_U4JriQ": "Marques Brownlee", "UCXuqSBlHAE6Xw-yeJA0Tunw": "Linus Tech Tips", "UCsBjURrPoezykLs9EqgamOA": "Fireship", "UC4QZ_LsYcvcq7qOsOhpAX4A": "ColdFusion" } },
  { id: "cooking", name: "Cooking", icon: "cooking", channels: { "UChBEbMKI1eCcejTtmI32UEw": "Joshua Weissman", "UCDq5v10l4wkV5-ZBIJJFbzQ": "Ethan Chlebowski", "UCLGNeElk4sNgzUrZr0c9krA": "Chef Jean-Pierre", "UCSuT9FSddzI6W5Bij9XwtmA": "Internet Shaquille" } },
  { id: "music", name: "Music", icon: "music", channels: { "UCJquYOG5EL82sKTfH9aMA9Q": "Rick Beato", "UC4eYXhJI4-7wSWc8UNRwD4A": "NPR Music" } },
  { id: "travel", name: "Travel", icon: "travel", channels: { "UC4ijq8Cg-8zQKx8OH12dUSw": "Kara and Nate", "UCvK4bOhULCpmLabd2pDMtnA": "Yes Theory" } },
  { id: "diy", name: "DIY", icon: "diy", channels: { "UCY1kMZp36IQSyNx_9h4mpCg": "Mark Rober", "UCzPsEwQIN1jHfDHUPjhHIgA": "Primitive Technology" } },
];
const ungrouped = { "UCSMOQeBJ2RAnuFungnQOxLg": "Blender", "UCX6b17PVsYBQ0ip5gyeme-Q": "CrashCourse", "UCpVm7bg6pXKo1Pr6k5kxG9A": "National Geographic", "UCLA_DiR1FfKNvjuUpBHmylQ": "NASA", "UCAuUUnT6oDeKwE6v1NGQxug": "TED", "UCBa659QWEk1AI4Tg--mrJ2A": "Tom Scott", "UC6nSFpj9HTCZ5t-N3Rm3-HA": "Vsauce", "UC9RM-iSvTu1uPJb8X5yp3EQ": "Wendover Productions" };
// What someone new might have, for Suggest groups to sort.
const unsorted = {
  "UCYzPXprvl5Y-Sf0g4vX-m6g": "jacksepticeye", "UCsvn_Po0SmunchJYOWpOxMg": "videogamedunkey", "UCS5Oz6CHmeoF7vSad0qqXfw": "DanTDM", "UC0VVYtw21rg2cokUystu2Dw": "SmallAnt",
  "UCMyOj6fhvKFMjxUCp3b_3gA": "Nick DiGiovanni", "UChBEbMKI1eCcejTtmI32UEw": "Joshua Weissman", "UCLGNeElk4sNgzUrZr0c9krA": "Chef Jean-Pierre",
  "UCyC_4jvPzLiSkJkLIkA7B8g": "Lindsey Stirling", "UCPZUQqtVDmcjm4NY5FkzqLA": "Rousseau", "UCJquYOG5EL82sKTfH9aMA9Q": "Rick Beato", "UC4eYXhJI4-7wSWc8UNRwD4A": "NPR Music",
  "UCBJycsmduvYEL83R_U4JriQ": "Marques Brownlee", "UCXuqSBlHAE6Xw-yeJA0Tunw": "Linus Tech Tips", "UCWFKCr40YwOZQx8FHU_ZqqQ": "JerryRigEverything",
  "UCe0TLA0EsQbE-MjuHXevj2A": "ATHLEAN-X™", "UC68TLK0mAEzUyHx5x5k-S1Q": "Jeff Nippard",
};

const listed = (channels, group) => Object.entries(channels).map(([id, name]) => ({ id, name, group }));
export const channels = [...groups.flatMap((group) => listed(group.channels, group.id)), ...listed(ungrouped, null)];
export const newcomer = listed(unsorted, null);
