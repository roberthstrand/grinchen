package karakter

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLastGruppeUtenFil(t *testing.T) {
	g, err := LastGruppe(filepath.Join(t.TempDir(), "finnes-ikke.json"))
	if err != nil {
		t.Fatal(err)
	}
	for _, k := range g.Medlemmer() {
		if k.Nivå() != 1 || k.XP != 0 {
			t.Errorf("%s starter på nivå %d med %d XP", k.Navn, k.Nivå(), k.XP)
		}
	}
}

func TestLagreOgLast(t *testing.T) {
	fil := filepath.Join(t.TempDir(), "gruppen.json")
	g := NyGruppe()
	g.Grinchen.GiXP(950)
	g.Forsvareren.GiXP(120)
	g.Forsvareren.Skade(5)
	if err := g.Lagre(fil); err != nil {
		t.Fatal(err)
	}

	lastet, err := LastGruppe(fil)
	if err != nil {
		t.Fatal(err)
	}
	if lastet.Grinchen.XP != 950 || lastet.Grinchen.Nivå() != 3 {
		t.Errorf("Grinchen: %d XP, nivå %d, vil ha 950 XP, nivå 3", lastet.Grinchen.XP, lastet.Grinchen.Nivå())
	}
	if lastet.Forsvareren.XP != 120 {
		t.Errorf("Forsvareren: %d XP, vil ha 120", lastet.Forsvareren.XP)
	}
	// En ny kjøring starter etter en lang hvil.
	if f := lastet.Forsvareren; f.HP != f.MaksHP() {
		t.Errorf("Forsvareren: HP = %d/%d, vil ha fulle livspoeng", f.HP, f.MaksHP())
	}
}

func TestLastØdelagtFil(t *testing.T) {
	fil := filepath.Join(t.TempDir(), "gruppen.json")
	if err := os.WriteFile(fil, []byte("{ikke json"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := LastGruppe(fil); err == nil {
		t.Error("vil ha feil for ødelagt fil, ikke en ny gruppe som overskriver fremgangen")
	}
}
