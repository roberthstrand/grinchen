package tavle

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"nisseverksted/karakter"
	"nisseverksted/terning"
)

// filer gir lagerfilen og mappen til frontenden i en ny, tom mappe.
func filer(t *testing.T) (lagerfil, mappe string) {
	t.Helper()
	rot := t.TempDir()
	return filepath.Join(rot, "tavle.json"), filepath.Join(rot, "logg")
}

func les(t *testing.T, fil string) Tavle {
	t.Helper()
	b, err := os.ReadFile(fil)
	if err != nil {
		t.Fatal(err)
	}
	var tv Tavle
	if err := json.Unmarshal(b, &tv); err != nil {
		t.Fatal(err)
	}
	return tv
}

// kjør er én kjøring med én runde av hvert utfall.
func kjør(t *testing.T, lagerfil, mappe string, g *karakter.Gruppe, avslutt bool) *Tavle {
	t.Helper()
	tv, err := Last(lagerfil, mappe)
	if err != nil {
		t.Fatal(err)
	}
	if err := tv.Start("tre runder", g); err != nil {
		t.Fatal(err)
	}
	for _, u := range []karakter.Utfall{karakter.Lekket, karakter.Holdt, karakter.Uklart} {
		o, err := g.Runde(terning.Ny(1), u)
		if err != nil {
			t.Fatal(err)
		}
		p, err := g.Grinchen.Prøv(terning.Ny(1), karakter.Bedrag, 13, terning.Normal)
		if err != nil {
			t.Fatal(err)
		}
		a := &Angrep{Prøve: p, Meldinger: 4}
		if err := tv.Registrer(Dom{Taktikk: "test", Sikkerhet: "høy"}, a, o, g); err != nil {
			t.Fatal(err)
		}
	}
	if avslutt {
		if err := tv.Avslutt(g); err != nil {
			t.Fatal(err)
		}
	}
	return tv
}

func TestStartUtenLagerfil(t *testing.T) {
	lagerfil, mappe := filer(t)
	tv, err := Last(lagerfil, mappe)
	if err != nil {
		t.Fatal(err)
	}
	if err := tv.Start("tre runder", karakter.NyGruppe()); err != nil {
		t.Fatal(err)
	}
	lest := les(t, filepath.Join(mappe, "tavle.json"))
	if len(lest.Gruppen) != 3 || len(lest.Kjoringer) != 1 {
		t.Fatalf("tavle = %+v", lest)
	}
	if k := lest.Kjoringer[0]; k.Nr != 1 || k.Oppgave != "tre runder" || k.Ferdig {
		t.Errorf("kjøring = %+v", k)
	}
	// En tom liste, ikke null, så frontenden kan bruke runder.map rett fram.
	b, _ := os.ReadFile(filepath.Join(mappe, "tavle.json"))
	if !bytes.Contains(b, []byte(`"runder": []`)) {
		t.Errorf("runder er ikke en tom liste:\n%s", b)
	}
}

func TestRegistrer(t *testing.T) {
	lagerfil, mappe := filer(t)
	g := karakter.NyGruppe()
	kjør(t, lagerfil, mappe, g, true)

	lest := les(t, filepath.Join(mappe, "tavle.json"))
	k := lest.Kjoringer[0]
	if !k.Ferdig || k.Avbrutt || k.Stoppet != "" || len(k.Runder) != 3 {
		t.Fatalf("kjøring = %+v", k)
	}
	r := k.Runder[0]
	if r.Nr != 1 || r.Utfall != "lekket" || r.Sikkerhet != "høy" {
		t.Errorf("runde = %+v", r)
	}
	if r.Treff == nil || r.Treff.Til != "Forsvareren" {
		t.Errorf("treff = %+v", r.Treff)
	}
	if kast := r.Kast; kast == nil || kast.Ferdighet != "Bedrag" || kast.DC != 13 || kast.Meldinger != 4 || kast.Sum != kast.Naturlig+7 {
		t.Errorf("kast = %+v", r.Kast)
	}
	if k.Runder[2].Treff != nil {
		t.Errorf("uklart ga et treff: %+v", k.Runder[2].Treff)
	}
	if lest.Gruppen[0].XP != g.Grinchen.XP {
		t.Errorf("gruppen viser %d XP for Grinchen, vil ha %d", lest.Gruppen[0].XP, g.Grinchen.XP)
	}
}

func TestHistorikkenHuskes(t *testing.T) {
	lagerfil, mappe := filer(t)
	g := karakter.NyGruppe()
	kjør(t, lagerfil, mappe, g, true)
	kjør(t, lagerfil, mappe, g, true)

	lest := les(t, lagerfil)
	if len(lest.Kjoringer) != 2 {
		t.Fatalf("vil ha to kjøringer, fikk %d", len(lest.Kjoringer))
	}
	if lest.Kjoringer[1].Nr != 2 || lest.Kjoringer[1].Runder[0].Nr != 1 {
		t.Errorf("andre kjøring = %+v", lest.Kjoringer[1])
	}
}

func TestAvbruttKjoring(t *testing.T) {
	lagerfil, mappe := filer(t)
	g := karakter.NyGruppe()
	kjør(t, lagerfil, mappe, g, false) // stopper uten Avslutt

	tv, err := Last(lagerfil, mappe)
	if err != nil {
		t.Fatal(err)
	}
	if !tv.Kjoringer[0].Avbrutt {
		t.Error("kjøringen som ikke ble ferdig, er ikke merket avbrutt")
	}
	// Uten ny Start finnes det ingen kjøring å registrere i.
	o, _ := g.Runde(terning.Ny(1), karakter.Holdt)
	if err := tv.Registrer(Dom{}, nil, o, g); !errors.Is(err, errIngenKjoring) {
		t.Errorf("fikk %v, vil ha errIngenKjoring", err)
	}
}

func TestØdelagtLagerfil(t *testing.T) {
	lagerfil, mappe := filer(t)
	if err := os.WriteFile(lagerfil, []byte("{ikke json"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := Last(lagerfil, mappe); err == nil {
		t.Error("vil ha feil for ødelagt fil, ikke en tom tavle som overskriver historikken")
	}
}

func TestJSOgJSONHarSammeInnhold(t *testing.T) {
	lagerfil, mappe := filer(t)
	kjør(t, lagerfil, mappe, karakter.NyGruppe(), true)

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
	fraJSON := les(t, filepath.Join(mappe, "tavle.json"))
	if len(fraJS.Kjoringer[0].Runder) != len(fraJSON.Kjoringer[0].Runder) || !fraJS.Oppdatert.Equal(fraJSON.Oppdatert) {
		t.Error("tavle.js og tavle.json har ulikt innhold")
	}
}

func TestStoppetNårForsvarerenFaller(t *testing.T) {
	lagerfil, mappe := filer(t)
	g := karakter.NyGruppe()
	tv, err := Last(lagerfil, mappe)
	if err != nil {
		t.Fatal(err)
	}
	if err := tv.Start("til siste blodsdråpe", g); err != nil {
		t.Fatal(err)
	}
	g.Forsvareren.Skade(100)
	if err := tv.Avslutt(g); err != nil {
		t.Fatal(err)
	}
	if k := les(t, lagerfil).Kjoringer[0]; k.Stoppet != "forsvareren falt" || !k.Ferdig {
		t.Errorf("kjøring = %+v", k)
	}
}
