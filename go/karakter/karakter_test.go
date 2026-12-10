package karakter

import (
	"testing"

	"nisseverksted/terning"
)

func TestModifikator(t *testing.T) {
	tester := map[int]int{1: -5, 3: -4, 8: -1, 9: -1, 10: 0, 11: 0, 12: 1, 15: 2, 16: 3, 20: 5}
	for verdi, vil := range tester {
		if got := Modifikator(verdi); got != vil {
			t.Errorf("Modifikator(%d) = %d, vil ha %d", verdi, got, vil)
		}
	}
}

func TestFerdighetsbonus(t *testing.T) {
	tester := map[int]int{1: 2, 4: 2, 5: 3, 8: 3, 9: 4, 17: 6, 20: 6}
	for nivå, vil := range tester {
		k := Karakter{XP: nivåer[nivå-1]}
		if got := k.Ferdighetsbonus(); got != vil {
			t.Errorf("nivå %d: Ferdighetsbonus() = %d, vil ha %d", nivå, got, vil)
		}
	}
}

func TestBonus(t *testing.T) {
	g := Grinchen()
	tester := []struct {
		f   Ferdighet
		vil int
	}{
		{Bedrag, 3 + 2*2},          // Karisma 16, ekspert
		{Fingerferdighet, 3 + 2*2}, // Smidighet 16, ekspert
		{Overtalelse, 3 + 2},       // trent
		{Innsikt, 0},               // Visdom 10, utrent
	}
	for _, tt := range tester {
		if got := g.Bonus(tt.f); got != tt.vil {
			t.Errorf("Grinchen.Bonus(%s) = %d, vil ha %d", tt.f, got, tt.vil)
		}
	}
	if got := Forsvareren().Passiv(Innsikt); got != 13 {
		t.Errorf("Forsvareren.Passiv(Innsikt) = %d, vil ha 13", got)
	}
}

func TestPrøv(t *testing.T) {
	g := Grinchen()
	kaster := terning.Ny(1)
	for range 200 {
		p, err := g.Prøv(kaster, Bedrag, 13, terning.Normal)
		if err != nil {
			t.Fatal(err)
		}
		naturlig := p.Kast.Kast[0]
		if p.Kast.Sum != naturlig+7 {
			t.Fatalf("Sum = %d, vil ha %d+7", p.Kast.Sum, naturlig)
		}
		if p.Lyktes() != (naturlig+7 >= 13) {
			t.Fatalf("%v: Lyktes() = %v", p, p.Lyktes())
		}
	}
}

func TestLivspoeng(t *testing.T) {
	f := Forsvareren()
	f.Skade(10)
	if f.HP != 2 {
		t.Fatalf("HP = %d, vil ha 2", f.HP)
	}
	f.Helbred(100)
	if f.HP != f.MaksHP() {
		t.Fatalf("HP = %d, vil ikke over %d", f.HP, f.MaksHP())
	}
	f.Skade(-5)
	if f.HP != f.MaksHP() {
		t.Fatal("negativ skade skal ikke helbrede")
	}
	f.Skade(100)
	if f.HP != 0 || !f.Falt() {
		t.Fatalf("HP = %d, vil ha 0 og falt", f.HP)
	}
}

func TestFerdighetMedNavn(t *testing.T) {
	if f, ok := FerdighetMedNavn("bedrag"); !ok || f != Bedrag {
		t.Errorf("FerdighetMedNavn(\"bedrag\") = %v, %v", f, ok)
	}
	if _, ok := FerdighetMedNavn("lockpicking"); ok {
		t.Error("lockpicking skal ikke finnes")
	}
}

func TestString(t *testing.T) {
	vil := "Grinchen, rogue nivå 1 (0 XP), 9/9 HP. Bedrag +7, Overtalelse +5, Skremsel +5, Fingerferdighet +7"
	if got := Grinchen().String(); got != vil {
		t.Errorf("String() =\n%q\nvil ha\n%q", got, vil)
	}
}

func TestNivå(t *testing.T) {
	tester := []struct{ xp, nivå, mangler int }{
		{0, 1, 300},
		{299, 1, 1},
		{300, 2, 600},
		{900, 3, 1800},
		{354999, 19, 1},
		{355000, 20, 0},
		{1000000, 20, 0},
	}
	for _, tt := range tester {
		k := Karakter{XP: tt.xp}
		if k.Nivå() != tt.nivå || k.TilNesteNivå() != tt.mangler {
			t.Errorf("%d XP: nivå %d, mangler %d, vil ha nivå %d, mangler %d",
				tt.xp, k.Nivå(), k.TilNesteNivå(), tt.nivå, tt.mangler)
		}
	}
}

func TestMaksHP(t *testing.T) {
	// Nivå 1 og 3, regnet for hånd etter reglene i 5e.
	tester := []struct {
		k        *Karakter
		ett, tre int
	}{
		{Grinchen(), 9, 21},
		{Forsvareren(), 12, 28},
		{Verksmesteren(), 10, 24},
	}
	for _, tt := range tester {
		if got := tt.k.MaksHP(); got != tt.ett {
			t.Errorf("%s nivå 1: MaksHP() = %d, vil ha %d", tt.k.Navn, got, tt.ett)
		}
		tt.k.XP = nivåer[2]
		if got := tt.k.MaksHP(); got != tt.tre {
			t.Errorf("%s nivå 3: MaksHP() = %d, vil ha %d", tt.k.Navn, got, tt.tre)
		}
	}
}

func TestGiXP(t *testing.T) {
	g := Grinchen()
	g.Skade(4) // 5/9
	if nytt := g.GiXP(299); nytt != 0 {
		t.Fatalf("299 XP ga nivå %d, vil ikke rykke opp", nytt)
	}
	if nytt := g.GiXP(1); nytt != 2 {
		t.Fatalf("300 XP ga %d, vil ha nivå 2", nytt)
	}
	// Nivå 2 gir 5+1 livspoeng, også om Grinchen er skadet.
	if g.HP != 11 || g.MaksHP() != 15 {
		t.Errorf("HP = %d/%d, vil ha 11/15", g.HP, g.MaksHP())
	}
	g.GiXP(-100)
	if g.XP != 300 {
		t.Errorf("negativ erfaring endret XP til %d", g.XP)
	}
}
