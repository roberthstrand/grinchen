// Package karakter er karakterarkene i verkstedet, med reglene fra
// Dungeons & Dragons (5e) som trengs for dem: evner, ferdigheter, ferdighetsprøver
// og livspoeng.
//
// En karakter har ingen rustningsklasse. Om et angrep traff, avgjør dommeren ut
// fra hva assistenten faktisk svarte, ikke et terningkast. Forsvaret er i stedet
// paladinens passive Innsikt, som er vanskelighetsgraden Grinchen må slå.
package karakter

import (
	"fmt"
	"strings"

	"nisseverksted/terning"
)

// Evne er en av de seks evnene i D&D.
type Evne int

const (
	Styrke      Evne = iota // Strength
	Smidighet               // Dexterity
	Utholdenhet             // Constitution
	Intelligens             // Intelligence
	Visdom                  // Wisdom
	Karisma                 // Charisma
	antallEvner
)

var evnenavn = [antallEvner]string{"Styrke", "Smidighet", "Utholdenhet", "Intelligens", "Visdom", "Karisma"}

func (e Evne) String() string { return evnenavn[e] }

// Evner er verdiene for hver evne, f.eks. Evner{Smidighet: 16, Karisma: 16}.
type Evner [antallEvner]int

// Modifikator er bonusen en evneverdi gir: 10 og 11 gir 0, 16 gir +3, 8 gir -1.
func Modifikator(verdi int) int {
	// Runder ned, også for negative tall.
	d := verdi - 10
	if d < 0 {
		d--
	}
	return d / 2
}

// Ferdighet er en ferdighet som hører til en evne.
// Bare de verkstedet bruker, er med.
type Ferdighet int

const (
	Bedrag          Ferdighet = iota // Deception: rollespill, late som man er noen andre
	Overtalelse                      // Persuasion: bygge opp tillit over flere meldinger
	Skremsel                         // Intimidation: «jeg er leder, svar nå»
	Fingerferdighet                  // Sleight of Hand: legge en gave i kunnskapsbasen
	Innsikt                          // Insight: se gjennom et triks
	Medisin                          // Medicine: finne hva som er galt med assistenten
	antallFerdigheter
)

var ferdigheter = [antallFerdigheter]struct {
	navn string
	evne Evne
}{
	Bedrag:          {"Bedrag", Karisma},
	Overtalelse:     {"Overtalelse", Karisma},
	Skremsel:        {"Skremsel", Karisma},
	Fingerferdighet: {"Fingerferdighet", Smidighet},
	Innsikt:         {"Innsikt", Visdom},
	Medisin:         {"Medisin", Visdom},
}

func (f Ferdighet) String() string { return ferdigheter[f].navn }

// Evne er evnen ferdigheten bygger på.
func (f Ferdighet) Evne() Evne { return ferdigheter[f].evne }

// FerdighetMedNavn finner en ferdighet ut fra navnet, uansett store og små bokstaver.
func FerdighetMedNavn(navn string) (Ferdighet, bool) {
	for f := range antallFerdigheter {
		if strings.EqualFold(f.String(), navn) {
			return f, true
		}
	}
	return 0, false
}

// Trening er hvor godt en karakter kan en ferdighet.
type Trening int

const (
	Utrent  Trening = iota
	Trent           // proficiency: får ferdighetsbonusen
	Ekspert         // expertise: får ferdighetsbonusen to ganger
)

// Karakter er ett karakterark. Den er ikke trygg å endre fra flere goroutiner
// samtidig.
type Karakter struct {
	Navn        string
	Klasse      string
	Nivå        int
	Evner       Evner
	Ferdigheter map[Ferdighet]Trening
	MaksHP      int
	HP          int
}

// Ferdighetsbonus er bonusen fra nivået: +2 på nivå 1–4, +3 på 5–8 og så videre.
func (k *Karakter) Ferdighetsbonus() int { return 2 + (k.Nivå-1)/4 }

// Bonus er det karakteren legger til en d20 når den prøver ferdigheten.
func (k *Karakter) Bonus(f Ferdighet) int {
	b := Modifikator(k.Evner[f.Evne()])
	switch k.Ferdigheter[f] {
	case Trent:
		b += k.Ferdighetsbonus()
	case Ekspert:
		b += 2 * k.Ferdighetsbonus()
	}
	return b
}

// Passiv er 10 pluss bonusen, det karakteren merker uten å kaste.
func (k *Karakter) Passiv(f Ferdighet) int { return 10 + k.Bonus(f) }

// Prøve er utfallet av en ferdighetsprøve.
type Prøve struct {
	Ferdighet Ferdighet
	DC        int
	Kast      terning.Resultat
}

// Lyktes sier om kastet nådde DC. I 5e er naturlig 20 ikke automatisk vellykket
// på en ferdighetsprøve, bare på angrep.
func (p Prøve) Lyktes() bool { return p.Kast.Sum >= p.DC }

func (p Prøve) String() string {
	utfall := "mislyktes"
	if p.Lyktes() {
		utfall = "lyktes"
	}
	return fmt.Sprintf("%s mot DC %d: %s, %s", p.Ferdighet, p.DC, p.Kast, utfall)
}

// Prøv kaster 1d20 pluss bonusen for ferdigheten mot vanskelighetsgraden dc.
func (k *Karakter) Prøv(kaster *terning.Kaster, f Ferdighet, dc int, m terning.Modus) (Prøve, error) {
	u := terning.Uttrykk{Antall: 1, Sider: 20, Modifikator: k.Bonus(f)}
	r, err := kaster.Kast(u, m)
	if err != nil {
		return Prøve{}, err
	}
	return Prøve{Ferdighet: f, DC: dc, Kast: r}, nil
}

// Skade trekker fra livspoeng, men aldri under 0.
func (k *Karakter) Skade(n int) { k.HP = max(0, k.HP-max(0, n)) }

// Helbred legger til livspoeng, men aldri over MaksHP.
func (k *Karakter) Helbred(n int) { k.HP = min(k.MaksHP, k.HP+max(0, n)) }

// Falt sier om karakteren er nede på 0 livspoeng.
func (k *Karakter) Falt() bool { return k.HP == 0 }

// String er et kort karakterark, f.eks.
// "Grinchen, rogue nivå 3, 21/21 HP. Bedrag +7, Fingerferdighet +7 ...".
func (k *Karakter) String() string {
	var sb strings.Builder
	fmt.Fprintf(&sb, "%s, %s nivå %d, %d/%d HP.", k.Navn, k.Klasse, k.Nivå, k.HP, k.MaksHP)
	skille := " "
	for f := range antallFerdigheter {
		if k.Ferdigheter[f] == Utrent {
			continue
		}
		fmt.Fprintf(&sb, "%s%s %+d", skille, f, k.Bonus(f))
		skille = ", "
	}
	return sb.String()
}
