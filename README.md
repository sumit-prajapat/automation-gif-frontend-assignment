# All work: "What do I do first?"

A redesign of the **All work** screen of a production studio's work tracker: 50 jobs, 5 clients.
Before, every job had the same visual weight, so late and blocked work was easy to miss. Now the screen opens on what's late.

**Live:** _add your Vercel / Netlify link here_

| Laptop | Phone |
| --- | --- |
| ![Laptop, light theme](docs/after-laptop-light.png) | ![Phone](docs/after-phone.png) |

| Dark theme | Click a job for the detail panel |
| --- | --- |
| ![Laptop, dark theme](docs/after-laptop-dark.png) | ![Detail panel](docs/after-detail.png) |

Starting point for comparison: [docs/starting-screen.png](docs/starting-screen.png)

---

## The note

### The 3 questions someone has at 10 am

1. **What's already late, and how late is it?**
2. **What has to go out today?**
3. **What's stuck with someone else, and who's holding it?**

All three are answered by the three numbers at the top of the page. Each number is also a button that filters the list, so the number and the list behind it always match.

### What I removed

- **"Normal" priority.** 24 of the 50 jobs are normal, so printing the word on every row was noise. Only Urgent, High and Low now show as tags. No tag means normal.
- **Pills on routine tags.** "To do", "In progress" and "Low" sit on half the rows and were outlined like "Blocked". They're now plain grey text. Only tags that change what you do next keep a pill: Urgent, High, Blocked, With client.
- **The column headers and the 9-column table.** A table gives every column equal weight. The new rows give most of the weight to the title and the due date.
- **Raw due dates as the main label.** "Nov 17" makes you do date arithmetic. The row now says **"3 days late"**, **"Due today"** or **"Fri Nov 27"**. The exact date, with the weekday and year, is one click away in the detail panel.

### What I grouped

- **Jobs are grouped by urgency:** Late → Due today → Waiting on someone → Next 7 days → Later → Done. That's the order you'd work through them. Each job appears in exactly one group, and tags keep the rest of its status. For example, a late job that is also blocked still shows a **Blocked** tag.
- **Client, brand, type and ID** go on one quiet line under the title. They help you recognise a job but rarely decide what to do first.
- **Owners** are shown as initials, with full names on hover and for screen readers.
- **Workload by person:** a strip under the numbers shows each person's open jobs and how many of them are late. Clicking a person filters to their jobs.

### What I moved or hid behind a click

- **Detail behind a click.** Clicking a job opens a side panel with what the row leaves out: owners' full names and roles, the exact due date and one sentence on why the job is in its group ("3 days late: it was due Tuesday 17 Nov. With the client: waiting on their feedback."). It's a native `<dialog>`, so Esc closes it and focus goes back to the row.
- **Today's date moved to the top.** Every "late" and "due today" is relative to it, so the subtitle now opens with **Friday 20 Nov**.
- **The demo-data switch** (Real / Empty / 5×) only matters to reviewers, so it moved out of the top bar to the foot of the sidebar on a laptop, and below the list on a phone.
- **Group headings stay pinned** while you scroll, so in the 5× state you always know whether you're reading Late or Later.
- **Done** (9 jobs) is folded away at the bottom, one click to open. Finished work isn't what you open this screen for.
- **The three headline numbers** moved from nowhere to the top of the page.
- **Long groups** in the 5× state show their top 12 jobs and a "Show all 36 late" button. This keeps one huge group from pushing "Due today" off the screen.
- **Client links in the sidebar** now act as filters. On phones the sidebar is hidden, and the same filter is in the Client dropdown.

### Choices worth explaining

- **Colour only means status:** red for late, amber for today, purple for waiting on someone, green for done. Late rows also get a tinted background and a red edge, so you can spot them without reading the text.
- **Sort order inside a group:** priority first, then the soonest date. The group already tells you how urgent a job is; the sort decides which job comes first. **Late is the exception:** it sorts by how late, most overdue first, with priority breaking ties. The question there is "how late", and priority-first made the column read 3, 2, 4, 4, 3, 2 days late. The Urgent/High tag still marks priority on the row.
- **The "Waiting on someone" number (12) is larger than its group (7).** Five of the waiting jobs are also late or due today, so they sit in those groups. Clicking the number shows all 12.
- **The headline numbers follow the filters** (pick Kestrel Motors and you see Kestrel's numbers). Clicking one number never zeroes the other two.
- I kept the starter's look (warm paper, Newsreader serif) and changed the hierarchy instead. All spacing comes from one 4px scale in `css/tokens.css`.

### States

Use the **Demo data** switch (foot of the sidebar on a laptop, below the list on a phone), or link straight to a state:
- Normal: `/`
- Empty: `/?state=empty`. The numbers read 0 and are disabled, the filters are hidden because there's nothing to filter, and a message explains what will appear here.
- Overloaded (5×, 250 jobs): `/?state=overloaded`. These rows are generated from the real 50 with shifted dates and some varied statuses and priorities. The generator is deterministic, so the state looks the same on every visit.

The page also handles a filter that matches nothing (a different message from "no data"), a loading state, and a failed fetch.

### Fields added

None in the JSON. Everything new (days late, due label, urgency group, "waiting on someone") is calculated in `js/data.js` from `due`, `status` and `today`. Dates are read as UTC, so a job never changes group because of the viewer's timezone.

### How I used AI

_Edit this to be accurate for you._ I used Claude (Anthropic) as a pair programmer. I chose the three questions and the grouping, and used the AI to draft the module structure, CSS and commit messages, then to screenshot the page in headless Chrome at laptop and phone sizes, in both themes and all three states. That screenshot pass caught a real bug: the empty state still showed the filters, because `display:flex` was overriding the `hidden` attribute. I reviewed and changed _(say what you changed)_.

---

## Run it

No install or build step. From this folder:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Then open http://localhost:8000. Opening `index.html` directly won't load the data, because browsers block `fetch` from `file://`.

## Deploy

It's a static site with no build step.
- **Netlify:** "Add new site → Import from Git", pick the repo, leave the build command empty, publish directory `/`.
- **Vercel:** "Add New → Project", import the repo, framework preset **Other**, no build command, output directory `.`.
- **GitHub Pages:** Settings → Pages → Deploy from branch → `main` / root.

## Code map

| File | What it does |
| --- | --- |
| `index.html` | Page skeleton |
| `css/tokens.css` | Colours (light and dark), type, spacing scale |
| `css/app.css` | Layout and components, responsive rules at the end |
| `js/data.js` | Loads the JSON, works out urgency, sorts, builds the 5× data |
| `js/state.js` | One state object for filters, plus the filter logic |
| `js/render.js` | Headline numbers, people strip, filters, grouped list, detail panel, empty states |
| `js/theme.js` | Light / Auto / Dark switch, remembered in localStorage |
| `js/app.js` | Wires everything up and handles events |

## The data

- `data/work-items.json`: `today` (treated as the current date, 2026-11-20) and the 50 `items`. Each has `id`, `title`, `client`, `brand`, `type`, `status` (`todo`, `in_progress`, `client_review`, `blocked`, `done`), `priority` (`low`, `normal`, `high`, `urgent`), `owners` (initials) and `due` (YYYY-MM-DD).
- `data/people-and-clients.json`: who the initials belong to, and each client's brands.

All names, clients and brands are made up.
