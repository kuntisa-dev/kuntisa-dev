import { readFileSync } from 'node:fs';

// Input is the contributionCalendar object from GitHub GraphQL. Render only
// public activity from the workflow token, without repository or author data.
const calendar = JSON.parse(readFileSync(0, 'utf8'));
const weeks = calendar.weeks;
const counts = weeks.flatMap(week => week.contributionDays.map(day => day.contributionCount));
if (weeks.length < 52 || weeks.length > 54 || !counts.every(Number.isInteger)) {
  throw new Error('Unexpected calendar data');
}
const active = counts.filter(Boolean).length;
const peak = Math.max(...counts);
const total = counts.reduce((a, b) => a + b, 0);
const left = 27, top = 104, pitch = 17, width = left * 2 + weeks.length * pitch - 3;
const palette = ['#373361', '#8163bc', '#dd699b', '#ff9276', '#ffdb7b'];
const levels = ['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE'];
const cells = [];
const route = [];
let month = -1;
let y = 3;
for (const [col,week] of weeks.entries()) {
  const x = left + pitch * col;
  const date = new Date(week.contributionDays[0].date);
  const current = date.getUTCMonth();
  if (current !== month && col < weeks.length - 2 && (col !== 0 || date.getUTCDate() < 19)) {
    const label = date.toLocaleString('en-US', {month:'short', timeZone:'UTC'});
    cells.push(`<text x="${x}" y="94" fill="#d0c9eb" font-size="14">${label}</text>`);
  }
  month = current;
  const stops = [];
  for (const [row,day] of week.contributionDays.entries()) {
    const color = palette[levels.indexOf(day.contributionLevel)] || palette[0];
    cells.push(`<rect x="${x}" y="${top+row*pitch}" width="14" height="14" rx="3" fill="${color}"/>`);
    if (day.contributionCount) stops.push(row);
  }
  // Follow active days in each week and weave through quieter stretches.
  if (stops.length === 0) stops.push(Math.round(3+2*Math.sin(col*0.6)));
  if (Math.abs(stops.at(-1)-y) < Math.abs(stops[0]-y)) stops.reverse();
  route.push([x,top+y*pitch]);
  for (const row of stops) {
    while (y !== row) {
      y += Math.sign(row-y);
      route.push([x,top+y*pitch]);
    }
  }
}
const path = route.map(([x,y],i) => `${(100*i/(route.length-1)).toFixed(2)}%{transform:translate(${x}px,${y}px)}`).join('');
const snake = Array.from({length:9},(_,i)=>{
  const j = 8-i;
  const color = ['#fff3bc','#ffd470','#ff9869'][j%3];
  const head = '<path fill="#191638" d="M4 3h3v3H4zM11 3h3v3h-3z"/><path fill="#ff7193" d="M15 9h7v2h-7zM21 7h3v2h-3zM21 11h3v2h-3z"/>';
  return `<g class="snake" style="animation-delay:${-3+j*0.15}s"><rect x="${j/3}" y="${j/3}" width="${15-2*j/3}" height="${15-2*j/3}" rx="4" stroke="#1a1439" stroke-width="2" fill="${color}"/>${j===0?head:''}</g>`;
}).join('');
const metrics = [[total,'contributions'],[active,'active days'],[peak,'on best day']].map(([num,label],i)=>
  `<text x="${left+i*244}" y="48" font-weight="bold" font-size="33" fill="${palette[4-i]}">${num}<tspan dx="10" fill="#fff3da" font-size="18" font-weight="normal">${label}</tspan></text>`
).join('');
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 248" width="${width}" height="248" font-family="monospace">
<title>${total} GitHub contributions on ${active} days in the past year. Most in one day: ${peak}.</title>
<style>
@keyframes crawl{${path}}
@keyframes fade{0%,100%{opacity:0}4%,96%{opacity:1}}
.snake{opacity:0;animation:crawl 23s linear infinite,fade 23s linear infinite}
@media(prefers-reduced-motion:reduce){.snake{display:none}}
</style>
<rect width="100%" height="100%" rx="14" fill="#1d193f"/>
${metrics}
<text x="${width-left}" y="46" text-anchor="end" fill="#dbd1ff" font-size="16">PAST YEAR</text>
<path stroke="#504a76" d="M${left} 67H${width-left}"/>
${cells.join('')}
${snake}
</svg>`);
