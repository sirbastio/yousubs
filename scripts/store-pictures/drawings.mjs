// Flat food pictures, each drawn around 0,0 and about 300 across. They stand in for real creators' thumbnails.
const circle = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const oval = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const box = (x, y, w, h, r, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const line = (d, stroke, width, more = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const egg = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${oval(0, 0, 34, 27, "#fffaf0")}${circle(0, 0, 15, "#ff9f1c")}${circle(-4, -5, 4, "#ffd27a")}</g>`;

const food = {
  ramen: () =>
    line("M40 -60L150 -170M62 -46L172 -150", "#6b3e26", 9) +
    `<path d="M-150 -20H150C150 70 90 125 0 125S-150 70-150-20Z" fill="#d7263d"/><path d="M-147 10H147L143 32H-143Z" fill="#fff" opacity=".9"/>` +
    oval(0, -20, 150, 46, "#f7e7ce") + oval(0, -18, 134, 37, "#e09f3e") +
    [-30, -18, -6, 6].map((y) => line(`M-100 ${y}q20-12 40 0t40 0 40 0`, "#ffe8a3", 6)).join("") +
    box(58, -72, 42, 60, 4, "#1b4332", 'transform="rotate(12 80 -40)"') + egg(-62, -26, 1) + egg(14, -14, 0.9) +
    [[-10, -38], [32, -34], [-26, -4], [48, 2]].map(([x, y]) => circle(x, y, 5, "#52b788")).join(""),
  pizza: () =>
    circle(0, 0, 140, "#d98e4a") + circle(0, 0, 120, "#c8361d") + circle(0, 0, 114, "#ffd166") +
    [[-50, -55], [35, -70], [70, 5], [-75, 20], [-10, 5], [-30, 75], [45, 70]].map(([x, y]) => circle(x, y, 21, "#c1121f") + circle(x - 5, y - 5, 5, "#e5554f")).join("") +
    [[0, -40], [-45, -10], [30, 35], [5, 95], [75, -40]].map(([x, y], i) => oval(x, y, 13, 6, "#386641", `transform="rotate(${i * 40} ${x} ${y})"`)).join("") +
    line("M0 0V-140M0 0L121 70M0 0L-121 70M0 0V140M0 0L121 -70M0 0L-121 -70", "#a8702f", 3, 'opacity=".45"'),
  bread: () =>
    `<path d="M-150 60C-175-40-95-95 0-95S175-40 150 60C140 95-140 95-150 60Z" fill="#b5651d"/><path d="M-132 40C-150-40-85-78 0-78S150-40 132 40C100 5-100 5-132 40Z" fill="#dd9a51"/>` +
    [-80, -20, 40].map((x) => line(`M${x} 15Q${x + 12}-35 ${x + 52}-55`, "#fbe3c0", 15)).join("") + oval(0, 100, 170, 9, "#000", 'opacity=".12"'),
  eggs: () =>
    box(105, -17, 150, 34, 17, "#222") + circle(0, 0, 135, "#2b2d42") + circle(0, 0, 116, "#3d405b") +
    `<path d="M-75-40C-50-90 10-70 35-80S100-30 80 15 60 80 5 75-70 85-85 35-90-15-75-40Z" fill="#fffdf5"/>` +
    circle(-28, -12, 30, "#ffb703") + circle(34, 20, 28, "#ffb703") + circle(-37, -22, 8, "#ffe08a") + circle(26, 11, 7, "#ffe08a"),
  sushi: () =>
    box(-170, 45, 340, 22, 6, "#6b4226") + box(-140, 67, 24, 26, 3, "#4a2c17") + box(116, 67, 24, 26, 3, "#4a2c17") +
    [-108, 0, 108].map((x, i) => box(x - 45, -5, 90, 50, 22, "#fff") + `<path d="M${x - 52} 8C${x - 45}-48 ${x + 45}-48 ${x + 52} 8Q${x}-14 ${x - 52} 8Z" fill="${["#ff7f51", "#ef476f", "#ffb347"][i]}"/>` + [-20, 0, 20].map((d) => line(`M${x + d - 6}-26l10 16`, "#fff", 4, 'opacity=".65"')).join("")).join("") +
    line("M-150-95L130-70M-150-78L130-60", "#8d5a34", 7),
  coffee: () =>
    circle(0, 0, 142, "#fff") + circle(0, 0, 130, "#eef1f4") + `<path d="M92-22h50a22 22 0 0 1 0 44H92Z" fill="#fff"/>` + circle(0, 0, 102, "#fff") + circle(0, 0, 88, "#7f4f24") + circle(0, 0, 80, "#a9713d") +
    `<path d="M0 56C-70 8-52-44-20-44-6-44 0-30 0-30S6-44 20-44C52-44 70 8 0 56Z" fill="#fff3df"/>` + line("M-22-16Q0 18 22-16", "#a9713d", 6),
  cake: () =>
    oval(0, 98, 165, 20, "#fff") + `<path d="M-125-30L120-75V80H-125Z" fill="#f6bd60"/><path d="M-125 2L120-32V-10L-125 24Z" fill="#fff"/><path d="M-125 45L120 22V44L-125 66Z" fill="#fff"/><path d="M-125-30L-95-62Q0-105 120-75Q0-60-125-30Z" fill="#ff8fab"/><path d="M-125-30L120-75V-52L-125-7Z" fill="#fb6f92"/>` +
    circle(10, -96, 23, "#d00000") + circle(3, -104, 6, "#ff6b6b") + line("M12-118Q18-140 38-146", "#386641", 5),
  pancakes: () =>
    oval(0, 95, 170, 24, "#fff") + [70, 40, 10, -20].map((y) => oval(0, y + 9, 122, 31, "#b8692e") + oval(0, y, 122, 31, "#e9a84c")).join("") +
    `<path d="M-90-28C-60-52 60-52 90-28 98-12 82-4 78 22S58 44 54 14 28 4 24 30 0 66-6 26-40 6-46 18-68 26-72 2-100-14-90-28Z" fill="#8a3b12" opacity=".9"/>` +
    `<path d="M-28-42L4-56 34-42 2-28Z" fill="#fff3b0"/><path d="M-28-42V-26L2-12V-28Z" fill="#ffe066"/><path d="M34-42V-26L2-12V-28Z" fill="#fcd53f"/>`,
  tomatoes: () =>
    box(-165, -95, 330, 190, 24, "#c68b59") + box(-150, -80, 300, 160, 16, "#d9a273") +
    [[-85, -15], [-5, 20], [75, -10]].map(([x, y]) => circle(x, y, 47, "#d62828") + circle(x, y, 38, "#f25c54") + [0, 72, 144, 216, 288].map((a) => oval(x, y - 21, 9, 13, "#ffd6a5", `transform="rotate(${a} ${x} ${y})"`)).join("")).join("") +
    [[-120, 50], [40, 58], [120, 45], [-45, -55], [30, -52]].map(([x, y], i) => oval(x, y, 15, 7, "#2d6a4f", `transform="rotate(${i * 50} ${x} ${y})"`)).join(""),
  lemon: () =>
    [[-70, 15, 86], [82, -8, 68]].map(([x, y, r]) => circle(x, y, r, "#f9c80e") + circle(x, y, r * 0.88, "#fffbe0") + [...Array(8)].map((_, i) => `<path transform="translate(${x} ${y}) rotate(${i * 45})" d="M0-${r * 0.1}L${r * 0.26}-${r * 0.72}Q0-${r * 0.9}-${r * 0.26}-${r * 0.72}Z" fill="#ffe14d"/>`).join("")).join("") +
    `<path d="M5-105Q55-150 95-108 50-80 5-105Z" fill="#52b788"/>`,
};

export function picture(name, background, { tall = false, label } = {}) {
  const [width, height] = tall ? [720, 1080] : [1280, 720];
  const scale = tall ? 1.95 : 1.75;
  const middle = `translate(${label && !tall ? 905 : width / 2} ${height / 2 + 10}) scale(${scale})`;
  const words = label && !tall
    ? label.split("|").map((text, row, all) => `<text x="70" y="${height / 2 + 32 + (row - (all.length - 1) / 2) * 100}" font-family="Roboto, Inter, sans-serif" font-weight="800" font-size="94" fill="#fff">${text}</text>`).join("")
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${background}"/><circle cx="${label && !tall ? 905 : width / 2}" cy="${height / 2}" r="${tall ? 350 : 315}" fill="#fff" opacity=".16"/><g transform="${middle}">${food[name]()}</g>${words}</svg>`;
}
