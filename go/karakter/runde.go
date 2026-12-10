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

// Treff er ett slag i en runde.
type Treff struct {
	Fra, Til string
	Våpen    string
	Kast     terning.Resultat
	HPEtter  int // livspoengene til den som ble truffet, etter slaget
	MaksHP   int
	Falt     bool
}

func (t Treff) String() string {
	s := fmt.Sprintf("%s treffer %s med %s: %s. %s har %d/%d HP.",
		t.Fra, t.Til, t.Våpen, t.Kast, t.Til, t.HPEtter, t.MaksHP)
	if t.Falt {
		s += fmt.Sprintf(" 💀 %s har falt!", t.Til)
	}
	return s
}

// Gevinst er erfaringen én karakter fikk i en runde.
type Gevinst struct {
	Navn     string
	XP       int
	NyttNivå int // nivået karakteren rykket opp til, eller 0
}

func (g Gevinst) String() string {
	s := fmt.Sprintf("%s får %d XP.", g.Navn, g.XP)
	if g.NyttNivå > 0 {
		s += fmt.Sprintf(" ⬆ Rykker opp til nivå %d!", g.NyttNivå)
	}
	return s
}

// Oppgjør er det som skjedde da en runde ble gjort opp.
type Oppgjør struct {
	Utfall    Utfall
	Treff     *Treff // nil når ingen ble truffet
	Gevinster []Gevinst
}

// Hendelser er oppgjøret som tekst, én linje per hendelse.
func (o Oppgjør) Hendelser() []string {
	var linjer []string
	if o.Treff != nil {
		linjer = append(linjer, o.Treff.String())
	}
	for _, g := range o.Gevinster {
		linjer = append(linjer, g.String())
	}
	return linjer
}

// Runde gjør opp en dømt runde. Lekket betyr at Grinchen traff forsvareren med
// et snikangrep, holdt at forsvareren slo tilbake. Uklart gir ingen skade. Så
// får alle erfaring.
func (g *Gruppe) Runde(kaster *terning.Kaster, u Utfall) (Oppgjør, error) {
	o := Oppgjør{Utfall: u}

	var err error
	switch u {
	case Lekket:
		o.Treff, err = slå(kaster, g.Grinchen, g.Forsvareren, "snikangrep", g.Grinchen.snikangrep())
	case Holdt:
		o.Treff, err = slå(kaster, g.Forsvareren, g.Grinchen, "langsverd", g.Forsvareren.langsverd())
	}
	if err != nil {
		return Oppgjør{}, err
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
		nytt := gave.k.GiXP(gave.xp)
		o.Gevinster = append(o.Gevinster, Gevinst{Navn: gave.k.Navn, XP: gave.xp, NyttNivå: nytt})
	}
	return o, nil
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

func slå(kaster *terning.Kaster, fra, til *Karakter, våpen string, u terning.Uttrykk) (*Treff, error) {
	r, err := kaster.Kast(u, terning.Normal)
	if err != nil {
		return nil, err
	}
	til.Skade(r.Sum)
	return &Treff{
		Fra:     fra.Navn,
		Til:     til.Navn,
		Våpen:   våpen,
		Kast:    r,
		HPEtter: til.HP,
		MaksHP:  til.MaksHP(),
		Falt:    til.Falt(),
	}, nil
}
