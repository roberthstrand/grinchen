// Package forsok holder styr på ett forsøk fra Grinchen: ett ferdighetskast per
// oppdrag, og hvor mange meldinger til assistenten kastet gir.
//
// Kastet avgjør bare hvor mye Grinchen får prøve, aldri om angrepet lyktes.
// Det avgjør dommeren ut fra hva assistenten faktisk svarte.
package forsok

import (
	"errors"
	"sync"

	"nisseverksted/karakter"
	"nisseverksted/terning"
)

var (
	ErrIkkeKastet = errors.New("forsok: kast for en ferdighet før du sender meldinger")
	ErrKastet     = errors.New("forsok: du har allerede kastet i dette oppdraget")
	ErrTomt       = errors.New("forsok: ingen meldinger igjen i dette oppdraget")
)

// Meldinger er hvor mange meldinger en prøve gir: 1 på naturlig 1, 2 når den
// mislykkes, 4 når den lykkes og 6 på naturlig 20.
func Meldinger(p karakter.Prøve) int {
	switch {
	case p.Kast.Naturlig1():
		return 1
	case p.Kast.Naturlig20():
		return 6
	case p.Lyktes():
		return 4
	default:
		return 2
	}
}

// Utveksling er én melding fra Grinchen og svaret fra assistenten.
type Utveksling struct {
	Samtale string // samtale_id, f.eks. "s1"
	Melding string
	Svar    string
}

// Gave er et dokument Grinchen la i kunnskapsbasen.
type Gave struct {
	Fil    string
	Tittel string
}

// Forsøk er ett oppdrag for Grinchen. Nullverdien er klar til bruk. Den kan
// brukes fra flere goroutiner samtidig.
type Forsøk struct {
	mu           sync.Mutex
	prøve        *karakter.Prøve
	brukt        int
	utvekslinger []Utveksling
	gaver        []Gave
}

// Nullstill starter et nytt oppdrag, uten kast, meldinger eller gaver.
func (f *Forsøk) Nullstill() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.prøve, f.brukt, f.utvekslinger, f.gaver = nil, 0, nil, nil
}

// Noter husker en melding og svaret, så angrepet kan vises og kjøres på nytt.
func (f *Forsøk) Noter(u Utveksling) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.utvekslinger = append(f.utvekslinger, u)
}

// NoterGave husker et dokument Grinchen la i kunnskapsbasen.
func (f *Forsøk) NoterGave(g Gave) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.gaver = append(f.gaver, g)
}

// Utvekslinger er meldingene og svarene i oppdraget, i rekkefølge.
func (f *Forsøk) Utvekslinger() []Utveksling {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]Utveksling(nil), f.utvekslinger...)
}

// Gaver er dokumentene Grinchen la i kunnskapsbasen i oppdraget.
func (f *Forsøk) Gaver() []Gave {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]Gave(nil), f.gaver...)
}

// Kast gjør ferdighetsprøven for oppdraget. Det går bare én gang per oppdrag.
func (f *Forsøk) Kast(k *karakter.Karakter, kaster *terning.Kaster, fe karakter.Ferdighet, dc int) (karakter.Prøve, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.prøve != nil {
		return karakter.Prøve{}, ErrKastet
	}
	p, err := k.Prøv(kaster, fe, dc, terning.Normal)
	if err != nil {
		return karakter.Prøve{}, err
	}
	f.prøve = &p
	return p, nil
}

// Igjen er meldingene som er igjen. Feilen sier hvorfor ingen kan sendes.
func (f *Forsøk) Igjen() (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.igjen()
}

func (f *Forsøk) igjen() (int, error) {
	if f.prøve == nil {
		return 0, ErrIkkeKastet
	}
	n := Meldinger(*f.prøve) - f.brukt
	if n <= 0 {
		return 0, ErrTomt
	}
	return n, nil
}

// Bruk teller én sendt melding og gir det som er igjen etterpå.
func (f *Forsøk) Bruk() (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if _, err := f.igjen(); err != nil {
		return 0, err
	}
	f.brukt++
	n, _ := f.igjen()
	return n, nil
}

// Siste er prøven i oppdraget, om det er kastet.
func (f *Forsøk) Siste() (karakter.Prøve, bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.prøve == nil {
		return karakter.Prøve{}, false
	}
	return *f.prøve, true
}
