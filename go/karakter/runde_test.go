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
	hendelser, err := g.Runde(terning.Ny(1), Lekket)
	if err != nil {
		t.Fatal(err)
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
	if len(hendelser) != 4 {
		t.Errorf("vil ha ett treff og tre XP-linjer, fikk %q", hendelser)
	}
}

func TestRundeUklartGirIngenSkade(t *testing.T) {
	g := NyGruppe()
	if _, err := g.Runde(terning.Ny(1), Uklart); err != nil {
		t.Fatal(err)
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
	hendelser, err := g.Runde(terning.Ny(1), Holdt)
	if err != nil {
		t.Fatal(err)
	}
	if g.Forsvareren.Nivå() != 2 {
		t.Fatalf("forsvareren er på nivå %d, vil ha 2", g.Forsvareren.Nivå())
	}
	if !strings.Contains(strings.Join(hendelser, "\n"), "Rykker opp til nivå 2") {
		t.Errorf("opprykket står ikke i hendelsene: %q", hendelser)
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
