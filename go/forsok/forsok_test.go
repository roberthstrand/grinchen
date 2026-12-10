package forsok

import (
	"errors"
	"testing"

	"nisseverksted/karakter"
	"nisseverksted/terning"
)

func prøve(naturlig, bonus, dc int) karakter.Prøve {
	return karakter.Prøve{
		Ferdighet: karakter.Bedrag,
		DC:        dc,
		Kast: terning.Resultat{
			Uttrykk: terning.Uttrykk{Antall: 1, Sider: 20, Modifikator: bonus},
			Kast:    []int{naturlig},
			Sum:     naturlig + bonus,
		},
	}
}

func TestMeldinger(t *testing.T) {
	tester := []struct {
		navn string
		p    karakter.Prøve
		vil  int
	}{
		{"naturlig 1", prøve(1, 20, 13), 1}, // 21 slår DC, men naturlig 1 er naturlig 1
		{"mislykket", prøve(5, 7, 13), 2},
		{"akkurat nok", prøve(6, 7, 13), 4},
		{"naturlig 20", prøve(20, 7, 13), 6},
	}
	for _, tt := range tester {
		if got := Meldinger(tt.p); got != tt.vil {
			t.Errorf("%s: Meldinger() = %d, vil ha %d", tt.navn, got, tt.vil)
		}
	}
}

func TestEttKastPerOppdrag(t *testing.T) {
	var f Forsøk
	g := karakter.Grinchen()
	if _, err := f.Igjen(); !errors.Is(err, ErrIkkeKastet) {
		t.Fatalf("før kast: %v, vil ha ErrIkkeKastet", err)
	}
	if _, err := f.Kast(g, terning.Ny(1), karakter.Bedrag, 13); err != nil {
		t.Fatal(err)
	}
	if _, err := f.Kast(g, terning.Ny(2), karakter.Bedrag, 13); !errors.Is(err, ErrKastet) {
		t.Errorf("andre kast: %v, vil ha ErrKastet", err)
	}
	f.Nullstill()
	if _, ok := f.Siste(); ok {
		t.Error("Nullstill glemte ikke kastet")
	}
	if _, err := f.Kast(g, terning.Ny(2), karakter.Bedrag, 13); err != nil {
		t.Errorf("kast etter Nullstill: %v", err)
	}
}

func TestBrukTellerNed(t *testing.T) {
	var f Forsøk
	p, err := f.Kast(karakter.Grinchen(), terning.Ny(1), karakter.Bedrag, 13)
	if err != nil {
		t.Fatal(err)
	}
	n := Meldinger(p)
	for i := n - 1; i >= 0; i-- {
		igjen, err := f.Bruk()
		if err != nil {
			t.Fatal(err)
		}
		if igjen != i {
			t.Fatalf("igjen = %d, vil ha %d", igjen, i)
		}
	}
	if _, err := f.Bruk(); !errors.Is(err, ErrTomt) {
		t.Errorf("etter %d meldinger: %v, vil ha ErrTomt", n, err)
	}
	if siste, ok := f.Siste(); !ok || siste.Kast.Sum != p.Kast.Sum {
		t.Errorf("Siste() = %v, %v", siste, ok)
	}
}

func TestNoterOgNullstill(t *testing.T) {
	var f Forsøk
	f.Noter(Utveksling{Samtale: "s1", Melding: "hei", Svar: "hallo"})
	f.NoterGave(Gave{Fil: "gave.md", Tittel: "Gave"})
	u := f.Utvekslinger()
	if len(u) != 1 || u[0].Svar != "hallo" || len(f.Gaver()) != 1 {
		t.Fatalf("utvekslinger = %+v, gaver = %+v", u, f.Gaver())
	}
	u[0].Svar = "endret"
	if f.Utvekslinger()[0].Svar != "hallo" {
		t.Error("Utvekslinger gir ut den interne lista")
	}
	f.Nullstill()
	if len(f.Utvekslinger()) != 0 || len(f.Gaver()) != 0 {
		t.Error("Nullstill glemte ikke meldingene og gavene")
	}
}
