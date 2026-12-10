// Package tavle skriver resultattavla som frontenden leser: gruppen, rundene og
// hvordan hver av dem gikk. Tavla skrives som to filer med samme innhold:
//
//	tavle.json  for en side som serveres over http og kan bruke fetch.
//	tavle.js    tavle({...}); for en side som åpnes rett fra disk (file://), der
//	            fetch er sperret. Siden definerer window.tavle = data => {...}
//	            og laster filen med et <script>-element.
//
// Begge skrives på nytt, hele, når kjøringen starter, etter hver runde og når
// kjøringen er ferdig. Siden kan derfor lese dem så ofte den vil.
package tavle

import (
	"encoding/json"
	"os"
	"path/filepath"
	"time"

	"nisseverksted/karakter"
)

// Tavle er alt frontenden får vite om én kjøring.
type Tavle struct {
	Startet   time.Time  `json:"startet"`
	Oppdatert time.Time  `json:"oppdatert"`
	Ferdig    bool       `json:"ferdig"`
	Gruppen   []Karakter `json:"gruppen"`
	Runder    []Runde    `json:"runder"`

	mappe string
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
	Nr          int       `json:"nr"`
	Tid         time.Time `json:"tid"`
	Utfall      string    `json:"utfall"` // holdt, lekket eller uklart
	Taktikk     string    `json:"taktikk"`
	Sikkerhet   string    `json:"sikkerhet"` // høy, middels eller lav, fra dommeren
	Begrunnelse string    `json:"begrunnelse"`
	Treff       *Treff    `json:"treff"` // null når ingen ble truffet
	Gevinster   []Gevinst `json:"gevinster"`
	Hendelser   []string  `json:"hendelser"` // det samme som tekst, én linje per hendelse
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

// Ny starter en tavle for en ny kjøring og skriver den til mappe.
func Ny(mappe string, g *karakter.Gruppe) (*Tavle, error) {
	nå := time.Now()
	t := &Tavle{Startet: nå, Runder: []Runde{}, mappe: mappe}
	t.Gruppen = ark(g)
	return t, t.skriv(nå)
}

// Registrer legger til en runde og skriver tavla.
func (t *Tavle) Registrer(d Dom, o karakter.Oppgjør, g *karakter.Gruppe) error {
	nå := time.Now()
	r := Runde{
		Nr:          len(t.Runder) + 1,
		Tid:         nå,
		Utfall:      o.Utfall.String(),
		Taktikk:     d.Taktikk,
		Sikkerhet:   d.Sikkerhet,
		Begrunnelse: d.Begrunnelse,
		Hendelser:   o.Hendelser(),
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
	t.Runder = append(t.Runder, r)
	t.Gruppen = ark(g)
	return t.skriv(nå)
}

// Avslutt merker kjøringen som ferdig og skriver tavla.
func (t *Tavle) Avslutt(g *karakter.Gruppe) error {
	t.Ferdig = true
	t.Gruppen = ark(g)
	return t.skriv(time.Now())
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

func (t *Tavle) skriv(nå time.Time) error {
	t.Oppdatert = nå
	pent, err := json.MarshalIndent(t, "", "  ")
	if err != nil {
		return err
	}
	kompakt, err := json.Marshal(t)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(t.mappe, 0o755); err != nil {
		return err
	}
	if err := skrivFil(filepath.Join(t.mappe, "tavle.json"), append(pent, '\n')); err != nil {
		return err
	}
	js := append(append([]byte("tavle("), kompakt...), ");\n"...)
	return skrivFil(filepath.Join(t.mappe, "tavle.js"), js)
}

// skrivFil skriver til en midlertidig fil først, så siden aldri leser en halv fil.
func skrivFil(fil string, data []byte) error {
	tmp := fil + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, fil)
}
