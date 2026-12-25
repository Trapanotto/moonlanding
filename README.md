# Eagle: Mondlandung im Browser

Lande die Mondfähre von Hand, von aussen gesehen: Wie 1969 steuert der Computer auf einen Krater voller Felsblöcke zu, und der Treibstoff reicht für gut eine Minute. Du fliegst darüber hinweg, suchst selbst eine freie, ebene Stelle und setzt auf. Der Computer hält nur Lage und Sinkrate, die du vorgibst. Drei Sterne gibt es, wenn du weich, eben und mit Treibstoffreserve landest. Danach steigst du aus und siehst den Mond durch den Helm: hüpfen, mit dem Jetpack fliegen, Rover fahren, Golf spielen, Kisten und Kristalle sammeln und die Aufgaben von Apollo 11 erledigen. Das Fernsehbild überträgt live zur Erde.

**Im Browser spielen:** https://trapanotto.github.io/moonlanding/

## Starten

```powershell
npm install
npm start
```

Der Browser öffnet `http://localhost:5173`. Das Spiel wählt die Bildqualität selbst und zeichnet die Szene bei Bedarf kleiner, damit es flüssig bleibt; das Bild wird danach scharf auf die volle Auflösung gebracht. Handys und Tablets bekommen einen Steuerknüppel und Knöpfe.

`npm run build` legt eine fertige Fassung in `dist/` ab. Sie läuft auf jedem Webserver und in jedem Unterordner, aber nicht per Doppelklick auf die Datei.

## Steuerung

| Landung | |
| --- | --- |
| W A S D | neigen und so in diese Richtung fliegen; loslassen richtet auf |
| Leertaste | Sinken abbremsen, steigen |
| Umschalt | schneller sinken |
| Q / E | drehen |
| R | sofort neu starten |

| Mond | |
| --- | --- |
| W A S D, Umschalt | laufen, rennen |
| Leertaste | hüpfen, in der Luft halten: Jetpack |
| E | benutzen, in den Rover steigen, Golf spielen |
| F, 1, 3 | Foto, Probenschaufel, Flagge |
| C | Helm- oder Aussensicht |
| V | Fernsehbild |
| T | Übersicht: was es zu tun gibt und wo |

| Rover | |
| --- | --- |
| W / S, A / D | Gas und Bremse, lenken |
| Umschalt, Leertaste | Turbo, driften |
| E | anhalten und aussteigen |

Anzeigen erscheinen nur, wenn sie gerade etwas nützen. Punkte und Sterne stehen nach der Landung, in der Pause und am Ende der Mission.

Beim Golf hält man die Leertaste zum Ausholen und lässt sie zum Schlagen los. P öffnet die Pause, dort lässt sich die Mission auch abschliessen.

## Der ursprüngliche Simulator

Die erste Fassung mit der Landung aus dem Cockpit, dem Rückstart und dem Landefilm ist weiterhin dabei: `?klassisch` an die Adresse hängen.

## Aufbau

- `src/main.js`: wählt zwischen Arcade (`src/play/start.js`) und Simulator (`src/classic.js`)
- `src/play/`: Flug (`lander.js`), Ablauf und Punkte (`game.js`), Rover, Golf, Sammeln und Rennen (`rover.js`, `golf.js`, `hunt.js`), Eingabe samt Touch (`controls.js`)
- `src/quality.js`: Qualitätsstufen und automatische Wahl
- `src/figures.bin`: vorberechnete Figuren (`npm run figures`), dadurch startet das Spiel schneller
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
