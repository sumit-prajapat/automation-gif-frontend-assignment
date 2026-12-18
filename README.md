# All work: "What do I do first?"

The **All work** screen of a production studio's tracker has 50 jobs across 5 clients. In the original, every job looked the same, so the late and blocked ones got lost. I redesigned it so the first thing you see is what's late.

**Live:** [wyrd-jobs-plain.netlify.app](https://wyrd-jobs-plain.netlify.app/) · the workspace itself is at [/work.html](https://wyrd-jobs-plain.netlify.app/work.html)

**React version** (same design, more features): [live](https://wyrd-jobs-mgmt.netlify.app/) · [code](https://github.com/sumit-prajapat/wyrd-frontend-project)

| Laptop | Phone |
| --- | --- |
| ![Laptop, light theme](docs/after-laptop-light.png) | ![Phone](docs/after-phone.png) |

| Dark theme | Detail panel |
| --- | --- |
| ![Laptop, dark theme](docs/after-laptop-dark.png) | ![Detail panel](docs/after-detail.png) |

Before: [docs/starting-screen.png](docs/starting-screen.png)

---

## The 3 questions

If I open this screen at 10 am, I want to know:

1. **What's already late, and how late is it?**
2. **What has to go out today?**
3. **What's stuck with someone else, and who's holding it?**

The three numbers at the top of the page answer these. Each number is also a filter, so clicking it shows exactly the jobs it counts.

## What I removed

- **"Normal" priority.** Almost half the jobs are normal, so the word on every row was just noise. Now only Urgent, High and Low show, and no tag means normal.
- **Pills on routine tags.** "To do", "In progress" and "Low" are plain grey text now. Only tags that change what you do next keep a pill: Urgent, High, Blocked and With client.
- **The 9-column table.** A table makes every column equally important. In the new rows, the title and the due date carry the weight.
- **Dates you have to work out.** "Nov 17" makes you count days. The row now says **"3 days late"** or **"Due today"**, and the exact date is in the detail panel.

## What I grouped

- **Jobs by urgency:** Late → Due today → Waiting on someone → Next 7 days → Later → Done, the order you'd actually work through them. Each job sits in one group, and its tags still tell the rest. A late job that's also blocked still shows **Blocked**.
- **Client, brand, type and ID** on one quiet line under the title. They help you recognise a job but rarely decide what to do first.
- **Owners** as initials, with full names on hover and for screen readers.
- **Workload by person** in a strip under the numbers: each person's open jobs and how many are late. Clicking a person shows only their jobs.

## What I moved or hid behind a click

- **Details:** clicking a job opens a side panel with full owner names and roles, the exact date, and one line on why the job is in its group.
- **Today's date** is at the top ("Friday 20 Nov"), because "late" and "due today" only make sense against it.
- **Done** is folded away at the bottom, one click to open.
- **Long groups** in the 5× state show 12 jobs plus a "Show all" button, so the Late group can't push "Due today" off the screen.
- **The demo data switch** (Real / Empty / 5×) is only for reviewers, so it sits at the foot of the sidebar (below the list on a phone).
- **Group headings** stay pinned while you scroll.
- **Every sidebar link works now.** Shoots, Post and Deliveries split the jobs by production stage, and every job is in exactly one stage. Admin shows each person's workload. Hiring says plainly that there's no data, instead of making it up. Client links filter the list.

## A few choices worth explaining

- **Colour only means status:** red is late, amber is today, purple is waiting, green is done. Late rows also get a red edge, so you can spot them without reading.
- **Late jobs are sorted by how late they are**, most overdue first. Other groups sort by priority, then date.
- **"Waiting on someone" shows 12, but its group has 7.** Five of those jobs are also late or due today, so they sit in those groups. Clicking the number shows all 12.
- **The numbers follow the filters.** Pick a client and you see that client's numbers.
- **I kept the starter's look** (warm paper, serif headings) and changed the hierarchy instead. All spacing comes from one 4px scale.
- **Contrast:** every text colour passes WCAG AA, checked with axe-core in both themes.
- **No new fields in the JSON.** Everything is worked out in `js/data.js`, and dates are read as UTC, so a job never changes group because of the viewer's timezone.

## States

- Normal: `/work.html`
- Empty: `/work.html?state=empty`. The numbers show 0, the filters are hidden, and a message explains what will appear here.
- Overloaded, 5× (250 jobs): `/work.html?state=overloaded`. Generated from the real 50 the same way every time.

It also handles a filter that matches nothing, loading, and a failed fetch.

## How I used AI

I used **Claude** (Anthropic), first on its own and then inside **Google Antigravity**.

**First version.** I gave Claude the brief and the starter repo. It proposed the three questions, the urgency groups and the new row design, then wrote the code in small commits. It checked the page with screenshots at laptop and phone sizes, in both themes and all three states, and that check caught a bug: the empty state still showed the filters.

**What I did.** I read through the code and the reasoning until I could explain each choice, like why "Normal" isn't shown and why dates are read as UTC. I pushed the code to my own repo, deployed it on Netlify and tested the live site on my laptop and phone.

**Improvements in Antigravity.** I asked Claude how to make the screen friendlier. From the list it suggested, I went with the first six: today's date at the top, sorting late jobs by how late they are, quieter tags, moving the demo switch out of the way, the detail panel, and pinned group headings. Later I had all the sidebar links fixed too.

**What I'd do differently:** I'd write down my own three questions before asking AI, so the first idea is mine.

---

## Run it

No install or build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 (overview) or http://localhost:8000/work.html (workspace). Opening the HTML file directly won't load the data.

**Deploy:** on Netlify, import the repo. `netlify.toml` already has the settings.

## Code map

| File | What it does |
| --- | --- |
| `index.html`, `css/landing.css`, `js/landing.js` | Overview page |
| `work.html` | The redesigned workspace |
| `css/tokens.css`, `css/app.css` | Colours, type and spacing; layout and components |
| `js/data.js` | Loads the JSON, works out urgency, sorts, builds the 5× data |
| `js/state.js`, `js/render.js`, `js/app.js` | Filter state, drawing the screen, events |
| `js/theme.js` | Light / Auto / Dark switch |

## The data

`data/work-items.json` has `today` (2026-11-20) and the 50 jobs. `data/people-and-clients.json` has the people and the clients. All names are made up.