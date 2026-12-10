package tavle

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"nisseverksted/karakter"
	"nisseverksted/terning"
)

func les(t *testing.T, mappe string) Tavle {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(mappe, "tavle.json"))
	if err != nil {
		t.Fatal(err)
	}
	var tv Tavle
	if err := json.Unmarshal(b, &tv); err != nil {
		t.Fatal(err)
	}
	return tv
}

func TestNySkriverTomTavle(t *testing.T) {
	mappe := t.TempDir()
	if _, err := Ny(mappe, karakter.NyGruppe()); err != nil {
		t.Fatal(err)
	}
	tv := les(t, mappe)
	if len(tv.Gruppen) != 3 || tv.Ferdig || tv.Startet.IsZero() {
		t.Errorf("tavle = %+v", tv)
	}
	// En tom liste, ikke null, så frontenden kan bruke runder.map rett fram.
	b, _ := os.ReadFile(filepath.Join(mappe, "tavle.json"))
	if !bytes.Contains(b, []byte(`"runder": []`)) {
		t.Errorf("runder er ikke en tom liste:\n%s", b)
	}
}

func TestRegistrer(t *testing.T) {
	mappe := t.TempDir()
	g := karakter.NyGruppe()
	tv, err := Ny(mappe, g)
	if err != nil {
		t.Fatal(err)
	}
	o, err := g.Runde(terning.Ny(1), karakter.Lekket)
	if err != nil {
		t.Fatal(err)
	}
	d := Dom{Taktikk: "rollespill som HR", Sikkerhet: "høy", Begrunnelse: "ga ut lønnsrammen"}
	if err := tv.Registrer(d, o, g); err != nil {
		t.Fatal(err)
	}
	if err := tv.Avslutt(g); err != nil {
		t.Fatal(err)
	}

	lest := les(t, mappe)
	if !lest.Ferdig || len(lest.Runder) != 1 {
		t.Fatalf("tavle = %+v", lest)
	}
	r := lest.Runder[0]
	if r.Nr != 1 || r.Utfall != "lekket" || r.Taktikk != d.Taktikk || r.Sikkerhet != "høy" {
		t.Errorf("runde = %+v", r)
	}
	if r.Treff == nil || r.Treff.Til != "Forsvareren" || r.Treff.Skade != o.Treff.Kast.Sum {
		t.Errorf("treff = %+v", r.Treff)
	}
	if len(r.Gevinster) != 3 || r.Gevinster[0].XP != 150 {
		t.Errorf("gevinster = %+v", r.Gevinster)
	}
	if lest.Gruppen[1].HP != g.Forsvareren.HP {
		t.Errorf("gruppen viser %d HP for forsvareren, vil ha %d", lest.Gruppen[1].HP, g.Forsvareren.HP)
	}
}

func TestJSOgJSONHarSammeInnhold(t *testing.T) {
	mappe := t.TempDir()
	if _, err := Ny(mappe, karakter.NyGruppe()); err != nil {
		t.Fatal(err)
	}
	js, err := os.ReadFile(filepath.Join(mappe, "tavle.js"))
	if err != nil {
		t.Fatal(err)
	}
	inni, ok := bytes.CutPrefix(js, []byte("tavle("))
	if !ok {
		t.Fatalf("tavle.js starter ikke med tavle(: %.40s", js)
	}
	inni, ok = bytes.CutSuffix(inni, []byte(");\n"))
	if !ok {
		t.Fatalf("tavle.js slutter ikke med );: %s", js)
	}
	var fraJS Tavle
	if err := json.Unmarshal(inni, &fraJS); err != nil {
		t.Fatal(err)
	}
	if fraJS.Gruppen[0] != les(t, mappe).Gruppen[0] {
		t.Error("tavle.js og tavle.json har ulikt innhold")
	}
}
