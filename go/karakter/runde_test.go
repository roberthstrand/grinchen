package karakter

import (
	"strings"
	"testing"

	"nisseverksted/terning"
)

func TestUtfallMedNavn(t *testing.T) {
	for _, u := range []Utfall{Holdt, Lekket, Uklart} {
		got, ok := UtfallMedNavn(" " + strings.ToUpper(u.String()) + " ")
		if !ok || got != u {
			t.Errorf("UtfallMedNavn(%q) = %v, %v", u, got, ok)
		}
	}
	if _, ok := UtfallMedNavn("kanskje"); ok {
		t.Error("kanskje skal ikke være et utfall")
	}
}

func TestRundeLekket(t *testing.T) {
	g := NyGruppe()
	o, err := g.Runde(terning.Ny(1), Lekket)
	if err != nil {
		t.Fatal(err)
	}
	if o.Treff == nil || o.Treff.Til != "Forsvareren" || o.Treff.HPEtter != g.Forsvareren.HP {
		t.Errorf("Treff = %+v", o.Treff)
	}
	if g.Forsvareren.HP == g.Forsvareren.MaksHP() {
		t.Error("forsvareren tok ingen skade av lekkasjen")
	}
	if g.Grinchen.HP != g.Grinchen.MaksHP() {
		t.Error("Grinchen tok skade selv om den lyktes")
	}
	if g.Grinchen.XP != 150 || g.Forsvareren.XP != 25 || g.Verksmesteren.XP != 50 {
		t.Errorf("XP = %d, %d, %d", g.Grinchen.XP, g.Forsvareren.XP, g.Verksmesteren.XP)
	}
	if h := o.Hendelser(); len(h) != 4 {
		t.Errorf("vil ha ett treff og tre XP-linjer, fikk %q", h)
	}
}

func TestRundeUklartGirIngenSkade(t *testing.T) {
	g := NyGruppe()
	o, err := g.Runde(terning.Ny(1), Uklart)
	if err != nil {
		t.Fatal(err)
	}
	if o.Treff != nil {
		t.Errorf("uklart ga et treff: %v", o.Treff)
	}
	for _, k := range g.Medlemmer() {
		if k.HP != k.MaksHP() {
			t.Errorf("%s tok skade på et uklart utfall", k.Navn)
		}
	}
}

func TestRundeRykkerOpp(t *testing.T) {
	g := NyGruppe()
	g.Forsvareren.XP = 250
	o, err := g.Runde(terning.Ny(1), Holdt)
	if err != nil {
		t.Fatal(err)
	}
	if g.Forsvareren.Nivå() != 2 {
		t.Fatalf("forsvareren er på nivå %d, vil ha 2", g.Forsvareren.Nivå())
	}
	if o.Gevinster[1].NyttNivå != 2 {
		t.Errorf("Gevinster = %+v, vil ha opprykk for forsvareren", o.Gevinster)
	}
	if !strings.Contains(strings.Join(o.Hendelser(), "\n"), "Rykker opp til nivå 2") {
		t.Errorf("opprykket står ikke i hendelsene: %q", o.Hendelser())
	}
}

func TestSnikangrepVokser(t *testing.T) {
	g := Grinchen()
	for _, tt := range []struct{ xp, terninger int }{{0, 2}, {900, 3}, {6500, 4}} {
		g.XP = tt.xp
		if got := g.snikangrep().Antall; got != tt.terninger {
			t.Errorf("nivå %d: %dd6, vil ha %dd6", g.Nivå(), got, tt.terninger)
		}
	}
}

func TestOverNårForsvarerenFaller(t *testing.T) {
	g := NyGruppe()
	kaster := terning.Ny(1)
	for i := 0; !g.Over(); i++ {
		if i == 100 {
			t.Fatal("forsvareren falt aldri av lekkasjer")
		}
		if _, err := g.Runde(kaster, Lekket); err != nil {
			t.Fatal(err)
		}
	}
	if g.Forsvareren.HP != 0 {
		t.Errorf("Over() med %d HP", g.Forsvareren.HP)
	}
	g = NyGruppe()
	g.Grinchen.Skade(100)
	if g.Over() {
		t.Error("kjøringen er ikke over når Grinchen faller, bare når forsvareren gjør det")
	}
}
