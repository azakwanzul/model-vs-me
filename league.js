// Hand-written content. Scores, plans and stats come from data.json (portfolio/build_data.py).
// Fill in LINKS to show them; empty links are hidden.
const LINKS = {github: "", linkedin: "", email: ""};

const TEAMS = {
  "ClaudePro":    {who: "The model's team", note: "GW1 to 8 replayed", c: "--cp"},
  "My team": {who: "My own judgement", note: "", c: "--ink"},
  "FreeHitter":   {who: "Best £100m team, rebuilt every week", note: "The ceiling", c: "--fh"},
  "NoLimit":      {who: "Best 15 every week, FPL rules but no budget", note: "", c: "--nl"}
};

const FINDINGS = [
  {top: 1, q: "Do bookmaker odds improve defender and keeper forecasts?", a: "Yes", stat: "p < 0.05 in both seasons", v: "adopted"},
  {top: 1, q: "Do −4 hits pay?", a: "Yes, when a move gains over 4 points across two weeks", stat: "two-week planning rule", v: "adopted"},
  {q: "Should we avoid players from clubs in bad recent form?", a: "No, they beat the model slightly", stat: "+0.07 pts, p = 0.036", v: "rule dropped"},
  {q: "Do teams playing first in a gameweek score more?", a: "No", stat: "p = 0.66", v: "rejected"},
  {q: "Does the market overrate collapsing defences?", a: "No, the market priced it right", stat: "form overstates by 0.35 goals", v: "rejected"},
  {top: 1, q: "Do playstyle matchups (possession, counter, low block, pressing) change results?", a: "No, the odds already price them", stat: "no pairing passes both seasons", v: "rejected"},
  {q: "Would Bayesian shrinkage of player form (pulling hot runs toward position and price) improve forecasts?", a: "No, the regression already shrinks form by about 77%", stat: "gain 0.001, p 0.20 and 0.62", det: "0.003 and 0.007", v: "rejected"},
  {q: "Should one huge haul count less in a player's form (capped at the top 5% of matches)?", a: "No, a small gain that could be chance", stat: "gain 0.005, p 0.38 and 0.33", det: "0.015 and 0.017", v: "rejected"},
  {q: "Do price, minutes, form or fixtures act on points in a curve rather than a straight line?", a: "No, straight lines are enough", stat: "gain 0.000 and 0.003, p 0.97 and 0.66", det: "0.014 and 0.019", v: "rejected"},
  {q: "Can luck be measured better by simulating every match from its chances?", a: "Yes for measuring luck (about 55% of a single match score); no gain as a forecasting input", stat: "forecast gain p 0.24 and 0.68", det: "0.015 and 0.014", v: "adopted"},
  {top: 1, q: "Do the most transferred-in players score more that gameweek?", a: "Yes, about 2 points more than similar-priced players. But they score their usual average, well below the week that made people buy them, and the model already expects it", stat: "+2.3 and +1.9 vs similar price, p < 0.001; vs model +0.43 and +0.02, p 0.04 and 0.92", v: "already in model"},
  {q: "Would training on more than two seasons improve forecasts?", a: "Not the full model. Points-if-he-plays alone gains in both past seasons when trained from 2021-22, but shows nothing this season, so it is on watch", stat: "ten seasons: gain 0.004 and 0.001, p 0.77 and 0.92; this season −0.054", det: "0.041 and 0.028", v: "rejected"},
  {top: 1, q: "Do players improve after their manager is sacked (the new-manager bounce)?", a: "No", stat: "+0.01 and −0.12 pts per match, p 0.96 and 0.34", v: "rejected"},
  {q: "Should a −4 hit be judged over 5 weeks instead of 2?", a: "Slightly better in both seasons, but not proven", stat: "+0.87 pts a week, p 0.39 and 0.52", v: "rejected"},
  {q: "Is it risky to own two defenders from the same club?", a: "They move together, but it barely changes a season", stat: "correlation 0.6, about 2 pts of season spread", v: "rejected"},
  {q: "Do flank and tactical matchups predict points?", a: "No", stat: "0 of 100 tests passed", v: "rejected"},
  {top: 1, q: "Does the model lag behind hot streaks?", a: "No, chasing streaks is what lags", stat: "streak tool built instead", v: "rejected"},
  {q: "Should individual player traits be model inputs?", a: "Role traits repeat, situational ones don't", stat: "failed the two-season bar", v: "rejected"},
  {q: "Should the model know who plays for a big-six club?", a: "A small gain, but not clear enough in either season", stat: "p 0.08 and 0.34", v: "rejected"}
];
