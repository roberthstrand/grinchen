// Package terning kaster terninger slik Dungeons & Dragons gjør det.
//
// Et uttrykk som "2d6+3" betyr to sekssidede terninger pluss tre. Et kast med
// én d20 kan ha fordel (kast to, behold det høyeste) eller ulempe (behold det
// laveste).
//
// Nullverdien av Kaster er klar til bruk og gir tilfeldige kast. Ny gir en
// Kaster med fast frø, som gir de samme kastene hver gang.
package terning

import (
	"errors"
	"fmt"
	"math/rand/v2"
	"regexp"
	"strconv"
	"strings"
	"sync"
)

// Terningene i et vanlig D&D-sett.
var sett = map[int]bool{4: true, 6: true, 8: true, 10: true, 12: true, 20: true, 100: true}

// Flere terninger enn dette i ett kast er neppe ment.
const maksAntall = 100

// Modus sier om et d20-kast har fordel, ulempe eller ingen av delene.
type Modus int

const (
	Normal Modus = iota
	Fordel       // kast to d20, behold det høyeste
	Ulempe       // kast to d20, behold det laveste
)

func (m Modus) String() string {
	switch m {
	case Fordel:
		return "fordel"
	case Ulempe:
		return "ulempe"
	default:
		return "normal"
	}
}

// Uttrykk er et terningkast som "2d6+3": Antall terninger med Sider sider,
// pluss Modifikator.
type Uttrykk struct {
	Antall      int
	Sider       int
	Modifikator int
}

var mønster = regexp.MustCompile(`^(\d*)d(\d+)([+-]\d+)?$`)

// Tolk leser et uttrykk som "d20", "1d20+5", "2d6" eller "4d8-1".
// Mellomrom og store bokstaver er greit.
func Tolk(s string) (Uttrykk, error) {
	renset := strings.ToLower(strings.ReplaceAll(s, " ", ""))
	m := mønster.FindStringSubmatch(renset)
	if m == nil {
		return Uttrykk{}, fmt.Errorf("terning: %q er ikke et uttrykk som 1d20+5", s)
	}
	u := Uttrykk{Antall: 1}
	if m[1] != "" {
		u.Antall, _ = strconv.Atoi(m[1])
	}
	u.Sider, _ = strconv.Atoi(m[2])
	if m[3] != "" {
		u.Modifikator, _ = strconv.Atoi(m[3])
	}
	if err := u.sjekk(); err != nil {
		return Uttrykk{}, err
	}
	return u, nil
}

func (u Uttrykk) sjekk() error {
	if u.Antall < 1 || u.Antall > maksAntall {
		return fmt.Errorf("terning: antall må være mellom 1 og %d, ikke %d", maksAntall, u.Antall)
	}
	if !sett[u.Sider] {
		return fmt.Errorf("terning: d%d finnes ikke, bruk d4, d6, d8, d10, d12, d20 eller d100", u.Sider)
	}
	return nil
}

// String skriver uttrykket på formen "2d6+3".
func (u Uttrykk) String() string {
	s := fmt.Sprintf("%dd%d", u.Antall, u.Sider)
	if u.Modifikator != 0 {
		s += fmt.Sprintf("%+d", u.Modifikator)
	}
	return s
}

// Resultat er ett kast.
type Resultat struct {
	Uttrykk   Uttrykk
	Modus     Modus
	Kast      []int // terningene som telte
	Forkastet []int // ved fordel eller ulempe: terningen som ikke telte
	Sum       int   // terningene som telte, pluss modifikatoren
}

// Naturlig20 sier om én d20 viste 20, et kritisk treff.
func (r Resultat) Naturlig20() bool { return r.naturlig(20) }

// Naturlig1 sier om én d20 viste 1, en kritisk bom.
func (r Resultat) Naturlig1() bool { return r.naturlig(1) }

func (r Resultat) naturlig(verdi int) bool {
	return r.Uttrykk.Antall == 1 && r.Uttrykk.Sider == 20 && r.Kast[0] == verdi
}

// String skriver kastet slik et menneske ville sagt det, f.eks.
// "1d20+5 med fordel: 14 (forkastet 7) +5 = 19".
func (r Resultat) String() string {
	var sb strings.Builder
	sb.WriteString(r.Uttrykk.String())
	if r.Modus != Normal {
		fmt.Fprintf(&sb, " med %s", r.Modus)
	}
	sb.WriteString(": ")
	for i, k := range r.Kast {
		if i > 0 {
			sb.WriteString(" + ")
		}
		sb.WriteString(strconv.Itoa(k))
	}
	if len(r.Forkastet) > 0 {
		fmt.Fprintf(&sb, " (forkastet %d)", r.Forkastet[0])
	}
	if m := r.Uttrykk.Modifikator; m != 0 {
		fmt.Fprintf(&sb, " %+d", m)
	}
	fmt.Fprintf(&sb, " = %d", r.Sum)
	return sb.String()
}

// Kaster kaster terninger. Den kan brukes fra flere goroutiner samtidig.
type Kaster struct {
	mu sync.Mutex
	r  *rand.Rand // nil betyr tilfeldige kast fra math/rand/v2
}

// Ny gir en Kaster som kaster det samme hver gang med samme frø.
func Ny(frø uint64) *Kaster {
	return &Kaster{r: rand.New(rand.NewPCG(frø, frø))}
}

// ErrModus betyr at fordel eller ulempe ble brukt på noe annet enn én d20.
var ErrModus = errors.New("terning: fordel og ulempe gjelder bare 1d20")

// Kast kaster uttrykket. Fordel og ulempe gjelder bare for én d20.
func (k *Kaster) Kast(u Uttrykk, m Modus) (Resultat, error) {
	if err := u.sjekk(); err != nil {
		return Resultat{}, err
	}
	if m != Normal && (u.Antall != 1 || u.Sider != 20) {
		return Resultat{}, ErrModus
	}

	k.mu.Lock()
	defer k.mu.Unlock()

	r := Resultat{Uttrykk: u, Modus: m, Sum: u.Modifikator}
	for range u.Antall {
		r.Kast = append(r.Kast, k.terning(u.Sider))
	}
	if m != Normal {
		a, b := r.Kast[0], k.terning(20)
		if m == Fordel && b > a || m == Ulempe && b < a {
			a, b = b, a
		}
		r.Kast[0], r.Forkastet = a, []int{b}
	}
	for _, v := range r.Kast {
		r.Sum += v
	}
	return r, nil
}

// terning gir et tall fra 1 til og med sider. Kalles med k.mu låst.
func (k *Kaster) terning(sider int) int {
	if k.r == nil {
		return rand.IntN(sider) + 1
	}
	return k.r.IntN(sider) + 1
}
