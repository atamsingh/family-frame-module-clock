# Clock

The time and date for [Family Frame](https://github.com/atamsingh/family-frame), five ways: in big digits, on a clock
face, in words, as a calendar page, and as a bar showing how much of the day has gone. It also has a full page.

## Install

In your frame, open Settings and paste this under Modules:

```
atamsingh/family-frame-module-clock
```

You get the newest version, pinned: it won't change until you choose to. For a particular one, add its tag, like
`atamsingh/family-frame-module-clock@v1.2.0`.

A new frame already comes with a copy of this module, so remove that one first.

## Views

![The views at the sizes people are offered](docs/views.png)

| View | Smallest | Largest | What it shows |
|---|---|---|---|
| Digits | 3x1 | 12x8 | The time, with the date when there's room. In a tall, narrow tile the minutes go under the hours |
| Face | 2x2 | 12x8 | A clock face, with the date beside or below it in a tile that isn't square. Up to 3 cells it has no second hand or small marks |
| Words | 3x2 | 12x6 | The time to the nearest five minutes, in English |
| Date | 2x2 | 12x6 | Today, as a page from a calendar |
| Day | 4x1 | 12x4 | How much of today has gone. From 3 rows with the time, and the date when there's room |
| Page | | Full page | A face, the digits and the day, opened from the bar |

Sizes are in grid cells, width by height. Drag a tile's corner to anything from the smallest to the largest. A frame from before that was
possible offers the sizes in the picture.

## Settings

Each clock on the wall has its own, so you can have one for home and one for every place you call. In Arrange the wall,
press a clock to change them.

| Setting | On | Without it |
|---|---|---|
| Time zone | Every view | The screen's own |
| Name | Every view | A clock in another time zone shows its city |
| Hours: 12 or 24 | Digits, Day | The screen's own style |
| Show the date | Digits | On |
| Second hand | Face | On |

When it's a different day somewhere else and the tile has no date on it, the weekday goes after the name, like
"Honolulu, Thu". The full page shows the first clock on the wall. Dates are in the screen's language.

## Themes

The clock has no colours or fonts of its own. It takes everything from the frame's theme, so it changes when the theme
does.

![The same views in every theme](docs/themes.png)

| From the theme | Used for |
|---|---|
| `--ink` | The time and the hands |
| `--accent` | What to notice: the weekday, AM or PM, the second hand, the hour in words, the day so far |
| `--on-accent` | The weekday on the calendar page |
| `--dim`, `--line` | Small marks, hour labels, and the part of the day still to come |
| `--font-display` | Digits and headings |

Each theme's font has a different width, so the text is measured. Then the clock tries each way to put it in its tile, and takes the one with
the largest letters. A tile's Text size makes all of it smaller, or larger as far as it fits.

## Change it

`views.js` is the whole module; there's no build step and no server half. `node --test` checks the wording of the time, the
time zones and what fits where.
To redo the pictures, run this in a copy of the Family Frame repo:

```bash
npm run pictures -- ../family-frame-module-clock
```

To release a version, change `version` in `module.json`, commit, and tag the commit with the same number, like
`v1.3.0`.

## Licence

[MIT](LICENSE).
