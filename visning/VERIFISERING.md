# Verifisering

Kjørt 10. desember 2026 i en ekte nettleser med three.js (innebygd Chromium, ikke Playwright),
servert med `python3 -m http.server 8080` fra roten av repoet. Hver fixture ble spilt med
`?kilde=replay&fil=fixtures/<navn>&fart=16&auto=1`. Tallene er lest fra siden med
`__visning.status()`, som leser gruppen og rundeloggen fra elementene i scenen.

## Runde 1

| Fixture | Sjekket | Resultat |
|---|---|---|
| `kampanje` | Gruppen til slutt: Grinchen nivå 2, 400 XP (500 til neste), 9/15. Forsvareren nivå 1, 200 XP (100), 0/12, falt. Verksmesteren nivå 1, 200 XP (100), 10/10. Terningene landet på `[3,2]`, `[4,4]` og `[3]`, d20 på 14, 9, 3 og 20. Rundelogg: lekket, lekket, holdt, uklart. 93 hendelser i panelet. Ingen feil i konsollen | OK |
| `uten-tavle` | Fire stempler, alle merket «fra loggen». Gruppen skjult. Ingen terninger, skade eller XP | OK |
| `omdopt` | Begge oppgjørene spilt fra tavla etter tre sekunder (loggen: 0, tavla: 2). Debug viser `skjonnsnissen`, `gjor_opp_runde` og `snus_i_arkivet` | OK |
| `ekstrafelt` | Ingenting brakk. `evner` og `assistentVersjon` står i debug og i rå JSON | OK |
| `feilet-oppgjor` | Én rad med feil i panelet, ett stempel, én runde | OK |
| `historikk` | Rundelogg med tre kjøringer: ferdig, avbrutt, pågår. Gruppen lik tavla til slutt | OK |
| `parallell` | Tre oppgjør rett etter hverandre, i riktig rekkefølge. Gruppen lik tavla | OK |
| `restart` | Feilet: et oppgjør fra første kjøring ble ferdig etter at den andre hadde startet, og havnet som runde i den nye | Rettet, se runde 2 |
| Ekte logg i `logg/` | Åpnet etter en ferdig kjøring (120 hendelser, tre runder). Gruppen lik tavla, ingen ukjente agenter eller verktøy. Tavla har et nytt felt, `kjoring.stoppet`, som vises i debug | OK |

## Runde 2

- `restart`: oppgjøret sjekker nå om en ny kjøring har startet, og rører i så fall ikke den nye. Rundelogg: `#1: lekket, lekket`, `#2: holdt, uklart`. OK.
- Animasjonene går på 0,4 av planens tempo som standard (`?tempo=`). `kampanje` gir samme tall som før.

## Ikke sjekket

- En kjøring fulgt direkte mens backend kjører. Visningen er bare prøvd mot en ferdig logg.
- Lyd og musikk. De er ikke hørt på, bare skrevet.
- Skarpe piksler ved 200 % zoom, og lesbarhet i et 1080p-opptak. Skjermbildene fra testingen var nedskalert.
- Gaveplanting og mimic. Backend har ikke verktøyet ennå, og ingen fixture bruker det.
- På `fart=16` rekker ikke scenen alltid siste oppgjør før neste kjøring i `restart` starter. Da kastes det som står i kø.
