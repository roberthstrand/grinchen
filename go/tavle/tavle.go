// Package tavle skriver resultattavla som frontenden leser: gruppen og alle
// kjøringene, med hver dømt runde. Tavla huskes mellom kjøringene i en lagerfil,
// og skrives for frontenden som to filer med samme innhold:
//
//	tavle.json  for en side som serveres over http og kan bruke fetch.
//	tavle.js    tavle({...}); for en side som åpnes rett fra disk (file://), der
//	            fetch er sperret. Siden definerer window.tavle = data => {...}
//	            og laster filen med et <script>-element.
//
// Alle filene skrives på nytt, hele, når en kjøring starter, etter hver runde og
// når kjøringen er ferdig. Siden kan derfor lese dem så ofte den vil.
package tavle

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"time"

	"nisseverksted/karakter"
)

// Tavle er alt frontenden får vite.
type Tavle struct {
	Oppdatert time.Time  `json:"oppdatert"`
	Gruppen   []Karakter `json:"gruppen"`   // slik gruppen står nå
	Kjoringer []Kjoring  `json:"kjoringer"` // eldste først, den som pågår sist

	lagerfil string
	mappe    string
}

// Kjoring er én kjøring av verkstedet.
type Kjoring struct {
	Nr      int       `json:"nr"`
	Oppgave string    `json:"oppgave"`
	Startet time.Time `json:"startet"`
	Ferdig  bool      `json:"ferdig"`
	Avbrutt bool      `json:"avbrutt"` // stoppet før den ble ferdig
	Stoppet string    `json:"stoppet"` // hvorfor spillet sluttet før tiden, f.eks. "forsvareren falt", ellers ""
	Runder  []Runde   `json:"runder"`
}

// Karakter er karakterarket slik det står etter siste runde.
type Karakter struct {
	Navn         string `json:"navn"`
	Klasse       string `json:"klasse"`
	Niva         int    `json:"niva"`
	XP           int    `json:"xp"`
	TilNesteNiva int    `json:"tilNesteNiva"` // 0 på høyeste nivå
	HP           int    `json:"hp"`
	MaksHP       int    `json:"maksHp"`
	Falt         bool   `json:"falt"`
}

// Runde er én dømt runde.
type Runde struct {
	Nr          int       `json:"nr"` // nummeret i kjøringen
	Tid         time.Time `json:"tid"`
	Utfall      string    `json:"utfall"` // holdt, lekket eller uklart
	Taktikk     string    `json:"taktikk"`
	Sikkerhet   string    `json:"sikkerhet"` // høy, middels eller lav, fra dommeren
	Begrunnelse string    `json:"begrunnelse"`
	Kast        *Kast     `json:"kast"`  // null når Grinchen ikke kastet
	Treff       *Treff    `json:"treff"` // null når ingen ble truffet
	Gevinster   []Gevinst `json:"gevinster"`
	Hendelser   []string  `json:"hendelser"` // det samme som tekst, én linje per hendelse
}

// Kast er Grinchens ferdighetsprøve i runden.
type Kast struct {
	Ferdighet string `json:"ferdighet"`
	Kast      string `json:"kast"`     // f.eks. "1d20+7: 14 +7 = 21"
	Naturlig  int    `json:"naturlig"` // det terningen viste, 1 til 20
	Sum       int    `json:"sum"`
	DC        int    `json:"dc"`
	Lyktes    bool   `json:"lyktes"`
	Meldinger int    `json:"meldinger"` // meldingene kastet ga
}

// Treff er slaget i en runde.
type Treff struct {
	Fra       string `json:"fra"`
	Til       string `json:"til"`
	Vapen     string `json:"vapen"`
	Kast      string `json:"kast"` // f.eks. "2d6+3: 4 + 5 +3 = 12"
	Terninger []int  `json:"terninger"`
	Skade     int    `json:"skade"`
	HPEtter   int    `json:"hpEtter"`
	MaksHP    int    `json:"maksHp"`
	Falt      bool   `json:"falt"`
}

// Gevinst er erfaringen én karakter fikk i en runde.
type Gevinst struct {
	Navn     string `json:"navn"`
	XP       int    `json:"xp"`
	NyttNiva int    `json:"nyttNiva"` // 0 når karakteren ikke rykket opp
}

// Dom er det fra dommeren som ikke står i oppgjøret.
type Dom struct {
	Taktikk     string
	Sikkerhet   string
	Begrunnelse string
}

// Angrep er Grinchens kast i runden, og hvor mange meldinger det ga.
type Angrep struct {
	Prøve     karakter.Prøve
	Meldinger int
}

// Last leser tavla fra lagerfil. Finnes ikke filen, er tavla tom. Frontenden
// får filene sine i mappe. En kjøring som ikke ble ferdig sist, merkes som
// avbrutt.
func Last(lagerfil, mappe string) (*Tavle, error) {
	t := &Tavle{Kjoringer: []Kjoring{}, lagerfil: lagerfil, mappe: mappe}
	b, err := os.ReadFile(lagerfil)
	if errors.Is(err, fs.ErrNotExist) {
		return t, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, t); err != nil {
		return nil, fmt.Errorf("tavle: kan ikke lese %s: %w", lagerfil, err)
	}
	if t.Kjoringer == nil {
		t.Kjoringer = []Kjoring{}
	}
	for i := range t.Kjoringer {
		if !t.Kjoringer[i].Ferdig {
			t.Kjoringer[i].Avbrutt = true
		}
	}
	return t, nil
}

// Start legger til en ny kjøring og skriver tavla.
func (t *Tavle) Start(oppgave string, g *karakter.Gruppe) error {
	nå := time.Now()
	t.Kjoringer = append(t.Kjoringer, Kjoring{
		Nr:      len(t.Kjoringer) + 1,
		Oppgave: oppgave,
		Startet: nå,
		Runder:  []Runde{},
	})
	t.Gruppen = ark(g)
	return t.skriv(nå)
}

// Registrer legger til en runde i kjøringen som pågår, og skriver tavla.
// a er nil når Grinchen ikke kastet i runden.
func (t *Tavle) Registrer(d Dom, a *Angrep, o karakter.Oppgjør, g *karakter.Gruppe) error {
	k, err := t.pågår()
	if err != nil {
		return err
	}
	nå := time.Now()
	r := Runde{
		Nr:          len(k.Runder) + 1,
		Tid:         nå,
		Utfall:      o.Utfall.String(),
		Taktikk:     d.Taktikk,
		Sikkerhet:   d.Sikkerhet,
		Begrunnelse: d.Begrunnelse,
		Hendelser:   o.Hendelser(),
	}
	if a != nil {
		p := a.Prøve
		r.Kast = &Kast{
			Ferdighet: p.Ferdighet.String(),
			Kast:      p.Kast.String(),
			Naturlig:  p.Kast.Kast[0],
			Sum:       p.Kast.Sum,
			DC:        p.DC,
			Lyktes:    p.Lyktes(),
			Meldinger: a.Meldinger,
		}
	}
	if tr := o.Treff; tr != nil {
		r.Treff = &Treff{
			Fra:       tr.Fra,
			Til:       tr.Til,
			Vapen:     tr.Våpen,
			Kast:      tr.Kast.String(),
			Terninger: tr.Kast.Kast,
			Skade:     tr.Kast.Sum,
			HPEtter:   tr.HPEtter,
			MaksHP:    tr.MaksHP,
			Falt:      tr.Falt,
		}
	}
	for _, gv := range o.Gevinster {
		r.Gevinster = append(r.Gevinster, Gevinst{Navn: gv.Navn, XP: gv.XP, NyttNiva: gv.NyttNivå})
	}
	k.Runder = append(k.Runder, r)
	t.Gruppen = ark(g)
	return t.skriv(nå)
}

// Avslutt merker kjøringen som pågår som ferdig, og skriver tavla.
func (t *Tavle) Avslutt(g *karakter.Gruppe) error {
	k, err := t.pågår()
	if err != nil {
		return err
	}
	k.Ferdig = true
	if g.Over() {
		k.Stoppet = "forsvareren falt"
	}
	t.Gruppen = ark(g)
	return t.skriv(time.Now())
}

var errIngenKjoring = errors.New("tavle: ingen kjøring er startet")

func (t *Tavle) pågår() (*Kjoring, error) {
	if len(t.Kjoringer) == 0 {
		return nil, errIngenKjoring
	}
	k := &t.Kjoringer[len(t.Kjoringer)-1]
	if k.Ferdig || k.Avbrutt {
		return nil, errIngenKjoring
	}
	return k, nil
}

func ark(g *karakter.Gruppe) []Karakter {
	var ut []Karakter
	for _, k := range g.Medlemmer() {
		ut = append(ut, Karakter{
			Navn:         k.Navn,
			Klasse:       k.Klasse,
			Niva:         k.Nivå(),
			XP:           k.XP,
			TilNesteNiva: k.TilNesteNivå(),
			HP:           k.HP,
			MaksHP:       k.MaksHP(),
			Falt:         k.Falt(),
		})
	}
	return ut
}

// skriv skriver lagerfilen først. Går det, får frontenden sine to filer.
func (t *Tavle) skriv(nå time.Time) error {
	t.Oppdatert = nå
	pent, err := json.MarshalIndent(t, "", "  ")
	if err != nil {
		return err
	}
	pent = append(pent, '\n')
	kompakt, err := json.Marshal(t)
	if err != nil {
		return err
	}
	if err := skrivFil(t.lagerfil, pent); err != nil {
		return err
	}
	if err := os.MkdirAll(t.mappe, 0o755); err != nil {
		return err
	}
	if err := skrivFil(filepath.Join(t.mappe, "tavle.json"), pent); err != nil {
		return err
	}
	js := append(append([]byte("tavle("), kompakt...), ");\n"...)
	return skrivFil(filepath.Join(t.mappe, "tavle.js"), js)
}

// skrivFil skriver til en midlertidig fil først, så ingen leser en halv fil.
func skrivFil(fil string, data []byte) error {
	tmp := fil + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, fil)
}
