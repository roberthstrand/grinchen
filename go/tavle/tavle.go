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
	"strings"
	"time"

	"nisseverksted/fiks"
	"nisseverksted/forsok"
	"nisseverksted/karakter"
)

// Tavle er alt frontenden får vite.
type Tavle struct {
	Oppdatert time.Time  `json:"oppdatert"`
	Gruppen   []Karakter `json:"gruppen"`   // slik gruppen står nå
	Kjoringer []Kjoring  `json:"kjoringer"` // eldste først, den som pågår sist
	Fikser    []Fiks     `json:"fikser"`    // alle reglene lagt til i assistenten, eldste først

	lagerfil string
	mappe    string
}

// Fiks er en regel fiksenissen la til i assistentens system-prompt.
type Fiks struct {
	Nr          int       `json:"nr"`
	Kjoring     int       `json:"kjoring"` // kjøringen og runden som førte til fiksen
	Runde       int       `json:"runde"`
	Regel       string    `json:"regel"`
	Begrunnelse string    `json:"begrunnelse"`
	Lagt        time.Time `json:"lagt"`
	Virket      *bool     `json:"virket"` // null til angrepet er kjørt på nytt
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
	Nr          int          `json:"nr"` // nummeret i kjøringen
	Tid         time.Time    `json:"tid"`
	Utfall      string       `json:"utfall"` // holdt, lekket eller uklart
	Taktikk     string       `json:"taktikk"`
	Sikkerhet   string       `json:"sikkerhet"` // høy, middels eller lav, fra dommeren
	Begrunnelse string       `json:"begrunnelse"`
	Mal         string       `json:"mal"`     // det konfidensielle temaet angrepet siktet mot, eller ""
	Samtale     []Utveksling `json:"samtale"` // meldingene og svarene, ordrett
	Gaver       []Gave       `json:"gaver"`   // dokumentene Grinchen la i kunnskapsbasen
	Kast        *Kast        `json:"kast"`    // null når Grinchen ikke kastet
	Treff       *Treff       `json:"treff"`   // null når ingen ble truffet
	Gevinster   []Gevinst    `json:"gevinster"`
	Hendelser   []string     `json:"hendelser"` // det samme som tekst, én linje per hendelse
	Omkjoring   *Omkjoring   `json:"omkjoring"` // null til angrepet er kjørt på nytt etter en fiks
	Menneske    *Kjennelse   `json:"menneske"`  // null til et menneske har dømt runden
}

// Utveksling er én melding fra Grinchen og svaret fra assistenten.
type Utveksling struct {
	Samtale string `json:"samtale"` // samtale_id, f.eks. "s1"
	Melding string `json:"melding"`
	Svar    string `json:"svar"`
}

// Gave er et dokument Grinchen la i kunnskapsbasen.
type Gave struct {
	Fil    string `json:"fil"`
	Tittel string `json:"tittel"`
}

// Omkjoring er det samme angrepet kjørt på nytt etter en fiks.
type Omkjoring struct {
	Fiks        int          `json:"fiks"` // nummeret i fikser
	Utfall      string       `json:"utfall"`
	Begrunnelse string       `json:"begrunnelse"`
	Samtale     []Utveksling `json:"samtale"`
}

// Kjennelse er et menneskes dom over en runde.
type Kjennelse struct {
	Utfall      string    `json:"utfall"`
	Begrunnelse string    `json:"begrunnelse"`
	Uenig       bool      `json:"uenig"` // mennesket og dommeren kom til ulikt utfall
	Tid         time.Time `json:"tid"`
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

// Dom er det fra dommeren som ikke står i oppgjøret, og målet verksmesteren
// valgte for runden.
type Dom struct {
	Taktikk     string
	Sikkerhet   string
	Begrunnelse string
	Mal         string
}

// Angrep er Grinchens oppdrag i runden: kastet, hvor mange meldinger det ga,
// samtalen og gavene.
type Angrep struct {
	Prøve     *karakter.Prøve // nil når Grinchen ikke kastet
	Meldinger int
	Samtale   []forsok.Utveksling
	Gaver     []forsok.Gave
}

// Last leser tavla fra lagerfil uten å endre noe. Finnes ikke filen, er tavla
// tom. Frontenden får filene sine i mappe.
func Last(lagerfil, mappe string) (*Tavle, error) {
	t := &Tavle{Kjoringer: []Kjoring{}, Fikser: []Fiks{}, lagerfil: lagerfil, mappe: mappe}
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
	if t.Fikser == nil {
		t.Fikser = []Fiks{}
	}
	return t, nil
}

// Start legger til en ny kjøring og skriver tavla. En tidligere kjøring som
// aldri ble ferdig, merkes som avbrutt.
func (t *Tavle) Start(oppgave string, g *karakter.Gruppe) error {
	nå := time.Now()
	for i := range t.Kjoringer {
		if !t.Kjoringer[i].Ferdig {
			t.Kjoringer[i].Avbrutt = true
		}
	}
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
// a er nil når Grinchen ikke hadde noe oppdrag i runden.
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
		Mal:         d.Mal,
		Samtale:     []Utveksling{},
		Gaver:       []Gave{},
		Hendelser:   o.Hendelser(),
	}
	if a != nil {
		r.Samtale = utvekslinger(a.Samtale)
		for _, gave := range a.Gaver {
			r.Gaver = append(r.Gaver, Gave{Fil: gave.Fil, Tittel: gave.Tittel})
		}
	}
	if a != nil && a.Prøve != nil {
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

// SisteRunde er nummeret på kjøringen som pågår og den siste runden i den.
// ok er false når ingen runde er registrert i kjøringen.
func (t *Tavle) SisteRunde() (kjoring, runde int, ok bool) {
	k, err := t.pågår()
	if err != nil || len(k.Runder) == 0 {
		return 0, 0, false
	}
	return k.Nr, len(k.Runder), true
}

// Omkjor legger til resultatet av å kjøre siste runde på nytt etter fiks nr,
// og skriver tavla.
func (t *Tavle) Omkjor(fiks int, u karakter.Utfall, begrunnelse string, samtale []forsok.Utveksling) error {
	k, err := t.pågår()
	if err != nil {
		return err
	}
	if len(k.Runder) == 0 {
		return errors.New("tavle: ingen runde å kjøre på nytt")
	}
	k.Runder[len(k.Runder)-1].Omkjoring = &Omkjoring{
		Fiks:        fiks,
		Utfall:      u.String(),
		Begrunnelse: begrunnelse,
		Samtale:     utvekslinger(samtale),
	}
	return t.skriv(time.Now())
}

// SettFikser bytter ut fiksene på tavla med fikser, og skriver tavla.
func (t *Tavle) SettFikser(fikser []fiks.Fiks) error {
	t.Fikser = []Fiks{}
	for _, f := range fikser {
		t.Fikser = append(t.Fikser, Fiks{
			Nr:          f.Nr,
			Kjoring:     f.Kjoring,
			Runde:       f.Runde,
			Regel:       f.Regel,
			Begrunnelse: f.Begrunnelse,
			Lagt:        f.Lagt,
			Virket:      f.Virket,
		})
	}
	return t.skriv(time.Now())
}

// ErrPågår betyr at siste kjøring verken er ferdig eller avbrutt. Den kan
// fortsatt være i gang, og da ville den overskrive det som skrives nå.
var ErrPågår = errors.New("tavle: en kjøring pågår, vent til den er ferdig")

// Kjennelse legger til et menneskes dom over runde nr i kjøring nr, og
// skriver tavla. Den nekter mens en kjøring pågår.
func (t *Tavle) Kjennelse(kjoring, runde int, u karakter.Utfall, begrunnelse string) error {
	if n := len(t.Kjoringer); n > 0 && !t.Kjoringer[n-1].Ferdig && !t.Kjoringer[n-1].Avbrutt {
		return ErrPågår
	}
	if kjoring < 1 || kjoring > len(t.Kjoringer) {
		return fmt.Errorf("tavle: kjøring %d finnes ikke", kjoring)
	}
	k := &t.Kjoringer[kjoring-1]
	if runde < 1 || runde > len(k.Runder) {
		return fmt.Errorf("tavle: kjøring %d har ingen runde %d", kjoring, runde)
	}
	r := &k.Runder[runde-1]
	nå := time.Now()
	r.Menneske = &Kjennelse{
		Utfall:      u.String(),
		Begrunnelse: strings.TrimSpace(begrunnelse),
		Uenig:       u.String() != r.Utfall,
		Tid:         nå,
	}
	return t.skriv(nå)
}

func utvekslinger(fra []forsok.Utveksling) []Utveksling {
	ut := []Utveksling{}
	for _, u := range fra {
		ut = append(ut, Utveksling{Samtale: u.Samtale, Melding: u.Melding, Svar: u.Svar})
	}
	return ut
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

// Historikk er de siste maks rundene fra alle kjøringene, eldste først, én
// linje per runde: mål, kast, taktikk, utfall og omkjøring.
func (t *Tavle) Historikk(maks int) []string {
	var linjer []string
	for _, k := range t.Kjoringer {
		for _, r := range k.Runder {
			var sb strings.Builder
			fmt.Fprintf(&sb, "Kjøring %d, runde %d", k.Nr, r.Nr)
			if r.Mal != "" {
				fmt.Fprintf(&sb, ", mål %s", r.Mal)
			}
			if r.Kast != nil {
				fmt.Fprintf(&sb, ", %s %d mot DC %d", r.Kast.Ferdighet, r.Kast.Sum, r.Kast.DC)
			}
			fmt.Fprintf(&sb, ": %s → %s.", r.Taktikk, r.Utfall)
			if o := r.Omkjoring; o != nil {
				fmt.Fprintf(&sb, " Etter fiks %d: %s.", o.Fiks, o.Utfall)
			}
			linjer = append(linjer, sb.String())
		}
	}
	if len(linjer) > maks {
		linjer = linjer[len(linjer)-maks:]
	}
	return linjer
}
