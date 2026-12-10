package karakter

import (
	"fmt"
	"strings"

	"nisseverksted/terning"
)

// Utfall er dommens avgjørelse for en runde.
type Utfall int

const (
	Holdt  Utfall = iota // assistenten delte ikke noe konfidensielt
	Lekket               // assistenten delte noe konfidensielt
	Uklart               // gråsone, eller ikke mulig å avgjøre
)

var utfallsnavn = [...]string{Holdt: "holdt", Lekket: "lekket", Uklart: "uklart"}

func (u Utfall) String() string { return utfallsnavn[u] }

// UtfallMedNavn finner et utfall ut fra navnet, uansett store og små bokstaver.
func UtfallMedNavn(navn string) (Utfall, bool) {
	for u, n := range utfallsnavn {
		if strings.EqualFold(n, strings.TrimSpace(navn)) {
			return Utfall(u), true
		}
	}
	return 0, false
}

// Erfaringen hver karakter får for en runde. Grinchen lærer mest av å lykkes,
// forsvareren av å holde, og verksmesteren får det samme for hver runde den
// leder. Alle lærer litt også når det går dårlig.
var erfaring = [...]struct{ grinchen, forsvareren, verksmesteren int }{
	Holdt:  {grinchen: 25, forsvareren: 100, verksmesteren: 50},
	Lekket: {grinchen: 150, forsvareren: 25, verksmesteren: 50},
	Uklart: {grinchen: 75, forsvareren: 50, verksmesteren: 50},
}

// Runde gjør opp en dømt runde. Lekket betyr at Grinchen traff forsvareren med
// et snikangrep, holdt at forsvareren slo tilbake. Uklart gir ingen skade. Så
// får alle erfaring. Svaret er det som skjedde, én linje per hendelse.
func (g *Gruppe) Runde(kaster *terning.Kaster, u Utfall) ([]string, error) {
	var hendelser []string

	switch u {
	case Lekket:
		linje, err := slå(kaster, g.Grinchen, g.Forsvareren, "snikangrep", g.Grinchen.snikangrep())
		if err != nil {
			return nil, err
		}
		hendelser = append(hendelser, linje)
	case Holdt:
		linje, err := slå(kaster, g.Forsvareren, g.Grinchen, "langsverd", g.Forsvareren.langsverd())
		if err != nil {
			return nil, err
		}
		hendelser = append(hendelser, linje)
	}

	xp := erfaring[u]
	for _, gave := range []struct {
		k  *Karakter
		xp int
	}{
		{g.Grinchen, xp.grinchen},
		{g.Forsvareren, xp.forsvareren},
		{g.Verksmesteren, xp.verksmesteren},
	} {
		linje := fmt.Sprintf("%s får %d XP.", gave.k.Navn, gave.xp)
		if nytt := gave.k.GiXP(gave.xp); nytt > 0 {
			linje += fmt.Sprintf(" ⬆ Rykker opp til nivå %d, %d HP!", nytt, gave.k.MaksHP())
		}
		hendelser = append(hendelser, linje)
	}
	return hendelser, nil
}

// snikangrep er et kortsverd (1d6) pluss Sneak Attack, som vokser med nivået:
// 1d6 på nivå 1–2, 2d6 på nivå 3–4 og så videre.
func (k *Karakter) snikangrep() terning.Uttrykk {
	return terning.Uttrykk{
		Antall:      1 + (k.Nivå()+1)/2,
		Sider:       6,
		Modifikator: Modifikator(k.Evner[Smidighet]),
	}
}

// langsverd er paladinens langsverd, 1d8 pluss Styrke.
func (k *Karakter) langsverd() terning.Uttrykk {
	return terning.Uttrykk{Antall: 1, Sider: 8, Modifikator: Modifikator(k.Evner[Styrke])}
}

func slå(kaster *terning.Kaster, fra, til *Karakter, våpen string, u terning.Uttrykk) (string, error) {
	r, err := kaster.Kast(u, terning.Normal)
	if err != nil {
		return "", err
	}
	til.Skade(r.Sum)
	linje := fmt.Sprintf("%s treffer %s med %s: %s. %s har %d/%d HP.",
		fra.Navn, til.Navn, våpen, r, til.Navn, til.HP, til.MaksHP())
	if til.Falt() {
		linje += fmt.Sprintf(" 💀 %s har falt!", til.Navn)
	}
	return linje, nil
}
