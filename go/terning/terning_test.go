package terning

import (
	"errors"
	"slices"
	"testing"
)

func TestTolk(t *testing.T) {
	tester := []struct {
		inn  string
		vil  Uttrykk
		feil bool
	}{
		{inn: "d20", vil: Uttrykk{Antall: 1, Sider: 20}},
		{inn: "1d20+5", vil: Uttrykk{Antall: 1, Sider: 20, Modifikator: 5}},
		{inn: "2d6", vil: Uttrykk{Antall: 2, Sider: 6}},
		{inn: " 4D8 - 1 ", vil: Uttrykk{Antall: 4, Sider: 8, Modifikator: -1}},
		{inn: "d100", vil: Uttrykk{Antall: 1, Sider: 100}},
		{inn: "", feil: true},
		{inn: "d7", feil: true},
		{inn: "0d6", feil: true},
		{inn: "101d6", feil: true},
		{inn: "2d6+", feil: true},
		{inn: "tjue", feil: true},
	}
	for _, tt := range tester {
		u, err := Tolk(tt.inn)
		if tt.feil {
			if err == nil {
				t.Errorf("Tolk(%q) = %v, vil ha feil", tt.inn, u)
			}
			continue
		}
		if err != nil {
			t.Errorf("Tolk(%q): %v", tt.inn, err)
			continue
		}
		if u != tt.vil {
			t.Errorf("Tolk(%q) = %+v, vil ha %+v", tt.inn, u, tt.vil)
		}
	}
}

func TestUttrykkString(t *testing.T) {
	for _, s := range []string{"1d20", "1d20+5", "2d6", "4d8-1"} {
		u, err := Tolk(s)
		if err != nil {
			t.Fatal(err)
		}
		if u.String() != s {
			t.Errorf("String() = %q, vil ha %q", u.String(), s)
		}
	}
}

func TestKastHolderSegInnenforGrensene(t *testing.T) {
	var k Kaster // nullverdien skal virke
	u := Uttrykk{Antall: 3, Sider: 6, Modifikator: 2}
	sett := map[int]bool{}
	for range 2000 {
		r, err := k.Kast(u, Normal)
		if err != nil {
			t.Fatal(err)
		}
		if len(r.Kast) != 3 {
			t.Fatalf("fikk %d terninger, vil ha 3", len(r.Kast))
		}
		sum := u.Modifikator
		for _, v := range r.Kast {
			if v < 1 || v > 6 {
				t.Fatalf("terningen viste %d", v)
			}
			sett[v] = true
			sum += v
		}
		if r.Sum != sum {
			t.Fatalf("Sum = %d, vil ha %d", r.Sum, sum)
		}
	}
	if len(sett) != 6 {
		t.Errorf("fikk bare %v på 2000 kast", sett)
	}
}

func TestSammeFrøGirSammeKast(t *testing.T) {
	u := Uttrykk{Antall: 5, Sider: 20}
	a, _ := Ny(42).Kast(u, Normal)
	b, _ := Ny(42).Kast(u, Normal)
	if !slices.Equal(a.Kast, b.Kast) {
		t.Errorf("samme frø ga %v og %v", a.Kast, b.Kast)
	}
}

func TestFordelOgUlempe(t *testing.T) {
	k := Ny(7)
	d20 := Uttrykk{Antall: 1, Sider: 20}
	for range 500 {
		f, err := k.Kast(d20, Fordel)
		if err != nil {
			t.Fatal(err)
		}
		if f.Kast[0] < f.Forkastet[0] {
			t.Fatalf("fordel beholdt %d og forkastet %d", f.Kast[0], f.Forkastet[0])
		}
		u, _ := k.Kast(d20, Ulempe)
		if u.Kast[0] > u.Forkastet[0] {
			t.Fatalf("ulempe beholdt %d og forkastet %d", u.Kast[0], u.Forkastet[0])
		}
	}
}

func TestFordelBareForEnD20(t *testing.T) {
	var k Kaster
	_, err := k.Kast(Uttrykk{Antall: 2, Sider: 20}, Fordel)
	if !errors.Is(err, ErrModus) {
		t.Errorf("fikk %v, vil ha ErrModus", err)
	}
}

func TestNaturlig(t *testing.T) {
	d20 := Uttrykk{Antall: 1, Sider: 20}
	tjue := Resultat{Uttrykk: d20, Kast: []int{20}}
	en := Resultat{Uttrykk: d20, Kast: []int{1}}
	if !tjue.Naturlig20() || tjue.Naturlig1() {
		t.Error("20 skal være naturlig 20")
	}
	if !en.Naturlig1() || en.Naturlig20() {
		t.Error("1 skal være naturlig 1")
	}
	toTerninger := Resultat{Uttrykk: Uttrykk{Antall: 2, Sider: 20}, Kast: []int{20, 20}}
	if toTerninger.Naturlig20() {
		t.Error("naturlig 20 gjelder bare én d20")
	}
}

func TestResultatString(t *testing.T) {
	r := Resultat{
		Uttrykk:   Uttrykk{Antall: 1, Sider: 20, Modifikator: 5},
		Modus:     Fordel,
		Kast:      []int{14},
		Forkastet: []int{7},
		Sum:       19,
	}
	vil := "1d20+5 med fordel: 14 (forkastet 7) +5 = 19"
	if r.String() != vil {
		t.Errorf("String() = %q, vil ha %q", r.String(), vil)
	}
}
