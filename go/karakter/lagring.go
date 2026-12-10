package karakter

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
)

// Gruppe er de tre karakterene i verkstedet.
type Gruppe struct {
	Grinchen      *Karakter
	Forsvareren   *Karakter
	Verksmesteren *Karakter
}

// NyGruppe gir en gruppe på nivå 1 uten erfaring.
func NyGruppe() *Gruppe {
	return &Gruppe{Grinchen(), Forsvareren(), Verksmesteren()}
}

// Medlemmer er karakterene i gruppen, i fast rekkefølge.
func (g *Gruppe) Medlemmer() []*Karakter {
	return []*Karakter{g.Grinchen, g.Forsvareren, g.Verksmesteren}
}

// Over sier om kjøringen er over fordi forsvareren har falt. Livspoengene
// kommer bare tilbake med en lang hvil, altså i neste kjøring.
func (g *Gruppe) Over() bool { return g.Forsvareren.Falt() }

// fremgang er det som lagres for hver karakter. Nivået står der bare så
// filen er lett å lese. Det regnes ut fra XP når filen lastes.
type fremgang struct {
	XP   int `json:"xp"`
	Nivå int `json:"nivå"`
}

// LastGruppe laster erfaringen fra fil, og gir en gruppe som har hvilt seg, med
// fulle livspoeng. Finnes ikke filen, starter gruppen på nivå 1.
func LastGruppe(fil string) (*Gruppe, error) {
	g := NyGruppe()
	b, err := os.ReadFile(fil)
	if errors.Is(err, fs.ErrNotExist) {
		return g, nil
	}
	if err != nil {
		return nil, err
	}
	var lagret map[string]fremgang
	if err := json.Unmarshal(b, &lagret); err != nil {
		return nil, fmt.Errorf("karakter: kan ikke lese %s: %w", fil, err)
	}
	for _, k := range g.Medlemmer() {
		k.XP = max(0, lagret[k.Navn].XP)
		k.Hvil()
	}
	return g, nil
}

// Lagre skriver erfaringen til fil. Den skriver til en midlertidig fil først,
// så en kjøring som avbrytes midt i, ikke ødelegger det som var lagret.
func (g *Gruppe) Lagre(fil string) error {
	lagret := map[string]fremgang{}
	for _, k := range g.Medlemmer() {
		lagret[k.Navn] = fremgang{XP: k.XP, Nivå: k.Nivå()}
	}
	b, err := json.MarshalIndent(lagret, "", "  ")
	if err != nil {
		return err
	}
	tmp := fil + ".tmp"
	if err := os.WriteFile(tmp, append(b, '\n'), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, fil)
}
