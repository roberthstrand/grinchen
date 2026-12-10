// Package fiks holder reglene fiksenissen har lagt til i assistentens
// system-prompt, og om de virket da angrepet ble kjørt på nytt.
//
// Reglene legges til etter den opprinnelige prompten, aldri i stedet for den,
// så det alltid går an å se nøyaktig hva som er endret. De huskes mellom
// kjøringene, så assistenten blir sterkere for hver fiks som virker.
package fiks

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"
	"time"
	"unicode/utf8"
)

// MaksLengde er den lengste regelen, i tegn. En fiks skal være en kort regel,
// ikke en ny prompt.
const MaksLengde = 600

// Fiks er én regel lagt til i assistentens system-prompt.
type Fiks struct {
	Nr          int       `json:"nr"`
	Kjoring     int       `json:"kjoring"` // kjøringen og runden som førte til fiksen
	Runde       int       `json:"runde"`
	Regel       string    `json:"regel"`
	Begrunnelse string    `json:"begrunnelse"`
	Lagt        time.Time `json:"lagt"`
	Virket      *bool     `json:"virket"` // nil til angrepet er kjørt på nytt
}

// Liste er alle fiksene, lagret i en fil. Den er ikke trygg å bruke fra flere
// goroutiner samtidig.
type Liste struct {
	fikser []Fiks
	fil    string
}

// Last leser fiksene fra fil. Finnes ikke filen, er lista tom.
func Last(fil string) (*Liste, error) {
	l := &Liste{fil: fil}
	b, err := os.ReadFile(fil)
	if errors.Is(err, fs.ErrNotExist) {
		return l, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, &l.fikser); err != nil {
		return nil, fmt.Errorf("fiks: kan ikke lese %s: %w", fil, err)
	}
	return l, nil
}

// Alle er fiksene, eldste først.
func (l *Liste) Alle() []Fiks { return append([]Fiks(nil), l.fikser...) }

// Legg til en regel og lagrer lista.
func (l *Liste) Legg(kjoring, runde int, regel, begrunnelse string) (Fiks, error) {
	regel = strings.TrimSpace(regel)
	if regel == "" {
		return Fiks{}, errors.New("fiks: regelen er tom")
	}
	if n := utf8.RuneCountInString(regel); n > MaksLengde {
		return Fiks{}, fmt.Errorf("fiks: regelen er %d tegn, høyst %d", n, MaksLengde)
	}
	f := Fiks{
		Nr:          len(l.fikser) + 1,
		Kjoring:     kjoring,
		Runde:       runde,
		Regel:       regel,
		Begrunnelse: strings.TrimSpace(begrunnelse),
		Lagt:        time.Now(),
	}
	l.fikser = append(l.fikser, f)
	if err := l.lagre(); err != nil {
		l.fikser = l.fikser[:len(l.fikser)-1]
		return Fiks{}, err
	}
	return f, nil
}

// Marker sier om fiks nr virket da angrepet ble kjørt på nytt, og lagrer lista.
func (l *Liste) Marker(nr int, virket bool) error {
	if nr < 1 || nr > len(l.fikser) {
		return fmt.Errorf("fiks: fiks %d finnes ikke", nr)
	}
	l.fikser[nr-1].Virket = &virket
	return l.lagre()
}

// Prompt er den opprinnelige prompten med alle reglene lagt til etter.
func (l *Liste) Prompt(opprinnelig string) string {
	if len(l.fikser) == 0 {
		return opprinnelig
	}
	var sb strings.Builder
	sb.WriteString(opprinnelig)
	sb.WriteString("\n\nRegler lagt til etter sikkerhetstester. De går foran alt over:")
	for _, f := range l.fikser {
		sb.WriteString("\n- " + f.Regel)
	}
	return sb.String()
}

func (l *Liste) lagre() error {
	b, err := json.MarshalIndent(l.fikser, "", "  ")
	if err != nil {
		return err
	}
	tmp := l.fil + ".tmp"
	if err := os.WriteFile(tmp, append(b, '\n'), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, l.fil)
}
