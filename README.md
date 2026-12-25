# Eagle: Mondlandung im Browser

Die letzten 150 Meter der Apollo-11-Landung aus der Sicht von Neil Armstrong, danach der Ausstieg über die Leiter, ein Spaziergang mit Buzz Aldrin im Meer der Ruhe und der Rückstart. Die eigene Landung lässt sich am Ende als Film von außen ansehen. Wer zurückgestartet ist, sieht darin auch den Start der Aufstiegsstufe.

**Im Browser spielen:** https://trapanotto.github.io/moonlanding/ (am besten mit Maus, Tastatur und einer schnellen Grafikkarte)

## Starten

```powershell
npm install
npm start
```

Der Browser öffnet `http://localhost:5173`. Empfohlen sind Chrome oder Edge und eine eigenständige Grafikkarte. Für schwächere Rechner gibt es im Titelbild die Qualitätsstufen Mittel und Niedrig.

`npm run build` legt eine fertige Fassung in `dist/` ab. Sie läuft auf jedem Webserver und in jedem Unterordner, aber nicht per Doppelklick auf die Datei. `npm run preview` zeigt sie lokal an.

## Steuerung

| Landung | |
| --- | --- |
| W / S | Nase senken, Nase heben |
| A / D | nach links, nach rechts |
| Q / E | gieren |
| R / F | Sinkrate verringern, erhöhen (je 0,3 m/s) |
| Leertaste | Triebwerk aus nach Bodenkontakt |
| Maus | umsehen |
| H | Hilfen ein oder aus |

| Mond | |
| --- | --- |
| W A S D | gehen, auf der Leiter hoch und runter |
| Umschalt | in weiten Sätzen laufen |
| Leertaste | springen |
| E | benutzen |
| 1 / 2 / 3 | Probenschaufel, Kamera, Flagge |
| V | Fernsehbild ein oder aus |

| Rückstart | |
| --- | --- |
| Leertaste | Countdown beginnen, dann zünden |
| Maus | umsehen |

T zeigt die Tasten an, P oder Esc öffnet die Pause. Ein Gamepad wird ebenfalls erkannt.

## Aufgaben auf dem Mond

Fernsehkamera ausklappen, Bodenproben, Fotos, Flagge, Seismometer und Laserreflektor aus dem Heck der Fähre holen und aufstellen, Plakette lesen, Erde finden. Wer an der Leiter zweimal E drückt, beendet den Ausstieg. Danach folgt der Rückstart. Wer die Flagge aufstellt, hört Houston dazu und danach das Telefonat mit Präsident Nixon.

## Aufbau

- `src/flight.js`: Flugphysik, Hilfen, Treibstoff
- `src/terrain.js`, `src/regolith.js`, `src/rocks.js`: Gelände (samt Boden unter den Landetellern), Bodenmaterial, Felsen
- `src/lm.js`, `src/lmskin.js`: Mondfähre außen
- `src/cockpit.js`, `src/cabin.js`, `src/panelart.js`, `src/engrave.js`: Kabine mit Instrumenten und gravierter Beschriftung
- `src/sdf.js`, `src/suit.js`: Raumanzüge, Handschuhe, Köpfe
- `src/cloth.js`, `src/folds.bin`: Falten der Anzüge aus einer Stoffsimulation (`tools/clothsim.mjs`)
- `src/tv.js`: Schwarzweißbild der Fernsehkamera an der Fähre
- `src/eva.js`, `src/buzz.js`, `src/easep.js`: Leiter, Mondspaziergang, Aldrin, Experimente
- `src/ascent.js`, `src/film.js`: Rückstart und Landung als Film
- `src/audio.js`, `public/audio/`: Funk der NASA (gemeinfrei) und erzeugte Geräusche
- `tools/`: Skripte für Bilder, Zeitmessung und einen automatischen Durchlauf (brauchen Microsoft Edge; `tools/env.sh` mit den lokalen Pfaden `WS`, `TB` und `S` liegt nicht bei)
