# Model vs Me

I built a statistics-first model to beat me at Fantasy Premier League. This site follows the race all season.

**Live site: https://azakwanzul.github.io/model-vs-me/**

## What's inside

- **Overview**: the season race, and how much of the gap is luck
- **Math**: ten fantasy questions answered with real maths, in plain language
- **FPL**: the four-team league, week by week, with the next plans
- **Build**: pick your own squad and see its forecast
- **Players and Clubs**: forecasts and stats, split home and away
- **Regressions and Model**: how the model works, and the ideas that failed testing

## How it works

Plain HTML, CSS and JavaScript with no build step. `data.json` is made by a separate Python project, which is not included here.

To run it locally:

```bash
python3 -m http.server 8000
```

## Data

Players, fixtures and points come from the official Fantasy Premier League API. Results and betting odds come from football-data.co.uk. This is an independent project, not affiliated with the Premier League.
